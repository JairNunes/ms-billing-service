import { Inject, Injectable, Logger } from '@nestjs/common';
import { Payment } from '@/domain/payment/payment.entity';
import { Events, PaymentRequestedPayload } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { MessagePublisher } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { IMercadoPagoGateway } from '../ports/mercado-pago.gateway.interface';
import { IPaymentRepository } from '../ports/payment.repository.interface';
import { MERCADO_PAGO_GATEWAY, PAYMENT_REPOSITORY } from '../ports/tokens';

export interface CreatePaymentResultView {
  paymentId: string;
  mpPaymentId: string;
  initPoint: string;
  status: string;
}

@Injectable()
export class CreatePaymentUseCase {
  private readonly logger = new Logger(CreatePaymentUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    @Inject(MERCADO_PAGO_GATEWAY) private readonly mp: IMercadoPagoGateway,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: MessagePublisher,
  ) {}

  async execute(
    payload: PaymentRequestedPayload,
    correlationId?: string,
  ): Promise<CreatePaymentResultView | null> {
    const { serviceOrderId, quoteId, amountCents, payer } = payload;
    try {
      const mpResult = await this.mp.createPayment({ serviceOrderId, quoteId, amountCents, payer });
      const payment = new Payment({
        serviceOrderId,
        quoteId,
        amountCents,
        mpPaymentId: mpResult.mpPaymentId,
      });
      const saved = await this.payments.create(payment);
      this.logger.log(
        { serviceOrderId, paymentId: saved.id, mpPaymentId: mpResult.mpPaymentId, correlationId },
        'payment.created.pending',
      );
      return {
        paymentId: saved.id!,
        mpPaymentId: mpResult.mpPaymentId,
        initPoint: mpResult.initPoint,
        status: saved.status,
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Failed to create payment';
      this.logger.error({ serviceOrderId, reason, correlationId }, 'payment.failed');
      await this.publisher.publish(
        buildEnvelope(
          Events.PaymentFailed,
          serviceOrderId,
          { serviceOrderId, reason },
          correlationId,
        ),
      );
      return null;
    }
  }
}
