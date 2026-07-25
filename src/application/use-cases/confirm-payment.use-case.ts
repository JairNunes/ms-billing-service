import { Inject, Injectable, Logger } from '@nestjs/common';
import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { Payment } from '@/domain/payment/payment.entity';
import { NotFoundError } from '@/shared/errors/domain.error';
import { Events } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { MessagePublisher } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { IMercadoPagoGateway } from '../ports/mercado-pago.gateway.interface';
import { IPaymentRepository } from '../ports/payment.repository.interface';
import { MERCADO_PAGO_GATEWAY, PAYMENT_REPOSITORY } from '../ports/tokens';

@Injectable()
export class ConfirmPaymentUseCase {
  private readonly logger = new Logger(ConfirmPaymentUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    @Inject(MERCADO_PAGO_GATEWAY) private readonly mp: IMercadoPagoGateway,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: MessagePublisher,
  ) {}

  async byMpPaymentId(mpPaymentId: string, correlationId?: string): Promise<void> {
    const payment = await this.payments.findByMpPaymentId(mpPaymentId);
    if (!payment) {
      throw new NotFoundError(`Payment not found for mpPaymentId ${mpPaymentId}`);
    }
    const remote = await this.mp.getPaymentStatus(mpPaymentId);
    await this.applyStatus(payment, remote.status, correlationId);
  }

  async byPaymentId(
    paymentId: string,
    outcome: 'approved' | 'rejected',
    correlationId?: string,
  ): Promise<void> {
    const payment = await this.payments.findById(paymentId);
    if (!payment) {
      throw new NotFoundError(`Payment not found: ${paymentId}`);
    }
    await this.applyStatus(payment, outcome, correlationId);
  }

  private async applyStatus(
    payment: Payment,
    remoteStatus: 'pending' | 'approved' | 'rejected' | 'refunded',
    correlationId?: string,
  ): Promise<void> {
    const { serviceOrderId } = payment;

    if (remoteStatus === 'approved') {
      if (payment.status === PaymentStatus.Approved) return;
      payment.approve();
      await this.payments.save(payment);
      this.logger.log({ serviceOrderId, paymentId: payment.id, correlationId }, 'payment.approved');
      await this.publisher.publish(
        buildEnvelope(
          Events.PaymentApproved,
          serviceOrderId,
          { serviceOrderId, paymentId: payment.id!, amountCents: payment.amountCents },
          correlationId,
        ),
      );
      return;
    }

    if (remoteStatus === 'rejected') {
      if (payment.status === PaymentStatus.Failed) return;
      payment.fail();
      await this.payments.save(payment);
      this.logger.warn({ serviceOrderId, paymentId: payment.id, correlationId }, 'payment.failed');
      await this.publisher.publish(
        buildEnvelope(
          Events.PaymentFailed,
          serviceOrderId,
          { serviceOrderId, reason: 'Payment rejected by Mercado Pago' },
          correlationId,
        ),
      );
      return;
    }

    this.logger.log(
      { serviceOrderId, paymentId: payment.id, remoteStatus, correlationId },
      'payment.webhook.noop',
    );
  }
}
