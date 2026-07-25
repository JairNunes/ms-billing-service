import { FakeMercadoPagoGateway } from '@/infrastructure/mercadopago/fake-mercado-pago.gateway';
import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';
import { Commands, Events, MessageEnvelope } from '@/shared/messaging/contracts';
import {
  InMemoryPaymentRepository,
  InMemoryProcessedMessageRepository,
  InMemoryQuoteRepository,
} from '../testing/in-memory-repositories';
import { CancelQuoteUseCase } from '../use-cases/cancel-quote.use-case';
import { CreatePaymentUseCase } from '../use-cases/create-payment.use-case';
import { GenerateQuoteUseCase } from '../use-cases/generate-quote.use-case';
import { RefundPaymentUseCase } from '../use-cases/refund-payment.use-case';
import { BillingCommandHandler } from './billing-command.handler';

function envelope(type: string, payload: any, messageId = 'm-1'): MessageEnvelope {
  return {
    messageId,
    sagaId: 'so-1',
    correlationId: 'corr-1',
    type: type as any,
    occurredAt: new Date().toISOString(),
    source: 'os-service',
    payload,
  };
}

describe('BillingCommandHandler', () => {
  let bus: InMemoryMessaging;
  let quotes: InMemoryQuoteRepository;
  let payments: InMemoryPaymentRepository;
  let processed: InMemoryProcessedMessageRepository;
  let mp: FakeMercadoPagoGateway;
  let handler: BillingCommandHandler;

  beforeEach(() => {
    bus = new InMemoryMessaging();
    quotes = new InMemoryQuoteRepository();
    payments = new InMemoryPaymentRepository();
    processed = new InMemoryProcessedMessageRepository();
    mp = new FakeMercadoPagoGateway();
    handler = new BillingCommandHandler(
      bus,
      processed,
      new GenerateQuoteUseCase(quotes, bus),
      new CreatePaymentUseCase(payments, mp, bus),
      new CancelQuoteUseCase(quotes),
      new RefundPaymentUseCase(payments, mp, bus),
    );
    handler.onModuleInit(); // registra subscriptions no bus
  });

  it('routes quote.requested to GenerateQuote (via bus.dispatch)', async () => {
    await bus.dispatch(
      envelope(Commands.QuoteRequested, {
        serviceOrderId: 'so-1',
        items: [{ description: 'x', quantity: 1, unitCents: 100 }],
      }),
    );
    expect(bus.publishedOfType(Events.QuoteGenerated)).toHaveLength(1);
    expect(await processed.wasProcessed('m-1')).toBe(true);
  });

  it('skips a duplicate messageId (idempotência)', async () => {
    const env = envelope(Commands.QuoteRequested, {
      serviceOrderId: 'so-1',
      items: [{ description: 'x', quantity: 1, unitCents: 100 }],
    });
    await handler.handle(env);
    await handler.handle(env);
    expect(bus.publishedOfType(Events.QuoteGenerated)).toHaveLength(1);
  });

  it('routes payment.requested to CreatePayment', async () => {
    await handler.handle(
      envelope(Commands.PaymentRequested, {
        serviceOrderId: 'so-1',
        quoteId: 'q-1',
        amountCents: 13000,
        payer: { email: 'a@b.com', document: '1' },
      }),
    );
    expect(payments.store.size).toBe(1);
  });

  it('routes quote.cancelled.requested to CancelQuote', async () => {
    const spy = jest.spyOn(quotes, 'findById');
    await handler.handle(
      envelope(Commands.QuoteCancelledRequested, { serviceOrderId: 'so-1', quoteId: 'q-1' }),
    );
    expect(spy).toHaveBeenCalledWith('q-1');
  });

  it('routes payment.refund.requested to RefundPayment', async () => {
    const spy = jest.spyOn(payments, 'findById');
    await handler.handle(
      envelope(Commands.PaymentRefundRequested, { serviceOrderId: 'so-1', paymentId: 'p-1' }),
    );
    expect(spy).toHaveBeenCalledWith('p-1');
  });

  it('ignores an unknown command type without marking it processed', async () => {
    await handler.handle(envelope('some.unknown.type', {}, 'm-x'));
    expect(await processed.wasProcessed('m-x')).toBe(false);
  });
});
