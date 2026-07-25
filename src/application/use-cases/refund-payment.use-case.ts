import { Inject, Injectable, Logger } from '@nestjs/common';
import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { PaymentRefundRequestedPayload, Events } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { MessagePublisher } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { IMercadoPagoGateway } from '../ports/mercado-pago.gateway.interface';
import { IPaymentRepository } from '../ports/payment.repository.interface';
import { MERCADO_PAGO_GATEWAY, PAYMENT_REPOSITORY } from '../ports/tokens';

@Injectable()
export class RefundPaymentUseCase {
  private readonly logger = new Logger(RefundPaymentUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    @Inject(MERCADO_PAGO_GATEWAY) private readonly mp: IMercadoPagoGateway,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: MessagePublisher,
  ) {}

  async execute(payload: PaymentRefundRequestedPayload, correlationId?: string): Promise<void> {
    const { serviceOrderId, paymentId } = payload;
    const payment = await this.payments.findById(paymentId);
    if (!payment) {
      this.logger.warn({ serviceOrderId, paymentId, correlationId }, 'payment.refund.notfound');
      return;
    }

    if (payment.status === PaymentStatus.Refunded) {
      await this.emitRefunded(serviceOrderId, payment.id!, correlationId);
      return;
    }

    if (payment.mpPaymentId) {
      await this.mp.refundPayment(payment.mpPaymentId);
    }
    payment.refund();
    await this.payments.save(payment);
    this.logger.log({ serviceOrderId, paymentId, correlationId }, 'payment.refunded');
    await this.emitRefunded(serviceOrderId, payment.id!, correlationId);
  }

  private async emitRefunded(serviceOrderId: string, paymentId: string, correlationId?: string) {
    await this.publisher.publish(
      buildEnvelope(
        Events.PaymentRefunded,
        serviceOrderId,
        { serviceOrderId, paymentId },
        correlationId,
      ),
    );
  }
}
