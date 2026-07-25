import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  Commands,
  MessageEnvelope,
  PaymentRefundRequestedPayload,
  PaymentRequestedPayload,
  QuoteCancelledRequestedPayload,
  QuoteRequestedPayload,
} from '@/shared/messaging/contracts';
import { MessageConsumer } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_CONSUMER } from '@/shared/messaging/messaging.tokens';
import { IProcessedMessageRepository } from '../ports/processed-message.repository.interface';
import { PROCESSED_MESSAGE_REPOSITORY } from '../ports/tokens';
import { CancelQuoteUseCase } from '../use-cases/cancel-quote.use-case';
import { CreatePaymentUseCase } from '../use-cases/create-payment.use-case';
import { GenerateQuoteUseCase } from '../use-cases/generate-quote.use-case';
import { RefundPaymentUseCase } from '../use-cases/refund-payment.use-case';

@Injectable()
export class BillingCommandHandler implements OnModuleInit {
  private readonly logger = new Logger(BillingCommandHandler.name);

  constructor(
    @Inject(MESSAGE_CONSUMER) private readonly consumer: MessageConsumer,
    @Inject(PROCESSED_MESSAGE_REPOSITORY)
    private readonly processed: IProcessedMessageRepository,
    private readonly generateQuote: GenerateQuoteUseCase,
    private readonly createPayment: CreatePaymentUseCase,
    private readonly cancelQuote: CancelQuoteUseCase,
    private readonly refundPayment: RefundPaymentUseCase,
  ) {}

  onModuleInit() {
    this.consumer.subscribe(Commands.QuoteRequested, (e) => this.handle(e));
    this.consumer.subscribe(Commands.PaymentRequested, (e) => this.handle(e));
    this.consumer.subscribe(Commands.QuoteCancelledRequested, (e) => this.handle(e));
    this.consumer.subscribe(Commands.PaymentRefundRequested, (e) => this.handle(e));
  }

  async handle(envelope: MessageEnvelope): Promise<void> {
    const { messageId, type, correlationId, sagaId } = envelope;

    if (await this.processed.wasProcessed(messageId)) {
      this.logger.log({ messageId, type, correlationId, sagaId }, 'message.duplicate.skip');
      return;
    }

    this.logger.log({ messageId, type, correlationId, sagaId }, 'command.received');

    switch (type) {
      case Commands.QuoteRequested:
        await this.generateQuote.execute(envelope.payload as QuoteRequestedPayload, correlationId);
        break;
      case Commands.PaymentRequested:
        await this.createPayment.execute(
          envelope.payload as PaymentRequestedPayload,
          correlationId,
        );
        break;
      case Commands.QuoteCancelledRequested:
        await this.cancelQuote.execute(
          envelope.payload as QuoteCancelledRequestedPayload,
          correlationId,
        );
        break;
      case Commands.PaymentRefundRequested:
        await this.refundPayment.execute(
          envelope.payload as PaymentRefundRequestedPayload,
          correlationId,
        );
        break;
      default:
        this.logger.warn({ messageId, type }, 'command.unknown.ignored');
        return;
    }

    await this.processed.markProcessed(messageId, type);
  }
}
