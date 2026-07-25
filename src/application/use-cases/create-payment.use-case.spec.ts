import { FakeMercadoPagoGateway } from '@/infrastructure/mercadopago/fake-mercado-pago.gateway';
import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';
import { Events } from '@/shared/messaging/contracts';
import { InMemoryPaymentRepository } from '../testing/in-memory-repositories';
import { CreatePaymentUseCase } from './create-payment.use-case';

describe('CreatePaymentUseCase', () => {
  let payments: InMemoryPaymentRepository;
  let mp: FakeMercadoPagoGateway;
  let bus: InMemoryMessaging;
  let useCase: CreatePaymentUseCase;

  const payload = {
    serviceOrderId: 'so-1',
    quoteId: 'q-1',
    amountCents: 13000,
    payer: { email: 'a@b.com', document: '12345678900' },
  };

  beforeEach(() => {
    payments = new InMemoryPaymentRepository();
    mp = new FakeMercadoPagoGateway();
    bus = new InMemoryMessaging();
    useCase = new CreatePaymentUseCase(payments, mp, bus);
  });

  it('creates a pending payment in the MP gateway and returns the init point', async () => {
    const result = await useCase.execute(payload, 'corr-1');
    expect(result).not.toBeNull();
    expect(result!.status).toBe('Pending');
    expect(result!.mpPaymentId).toMatch(/^fake-mp-/);
    expect(result!.initPoint).toContain('checkout');
    expect(payments.store.size).toBe(1);
    // não publica payment.approved ainda — só depois do webhook
    expect(bus.publishedOfType(Events.PaymentApproved)).toHaveLength(0);
  });

  it('publishes payment.failed when the MP gateway throws', async () => {
    jest.spyOn(mp, 'createPayment').mockRejectedValueOnce(new Error('MP unavailable'));
    const result = await useCase.execute(payload, 'corr-2');
    expect(result).toBeNull();
    const failed = bus.publishedOfType(Events.PaymentFailed);
    expect(failed).toHaveLength(1);
    expect((failed[0].payload as any).reason).toBe('MP unavailable');
  });

  it('uses a generic reason when a non-Error value is thrown', async () => {
    jest.spyOn(mp, 'createPayment').mockRejectedValueOnce('weird');
    const result = await useCase.execute(payload);
    expect(result).toBeNull();
    const failed = bus.publishedOfType(Events.PaymentFailed);
    expect((failed[0].payload as any).reason).toBe('Failed to create payment');
  });
});
