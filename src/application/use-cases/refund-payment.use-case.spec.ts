import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { Payment } from '@/domain/payment/payment.entity';
import { FakeMercadoPagoGateway } from '@/infrastructure/mercadopago/fake-mercado-pago.gateway';
import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';
import { Events } from '@/shared/messaging/contracts';
import { InMemoryPaymentRepository } from '../testing/in-memory-repositories';
import { RefundPaymentUseCase } from './refund-payment.use-case';

describe('RefundPaymentUseCase', () => {
  let payments: InMemoryPaymentRepository;
  let mp: FakeMercadoPagoGateway;
  let bus: InMemoryMessaging;
  let useCase: RefundPaymentUseCase;

  beforeEach(() => {
    payments = new InMemoryPaymentRepository();
    mp = new FakeMercadoPagoGateway();
    bus = new InMemoryMessaging();
    useCase = new RefundPaymentUseCase(payments, mp, bus);
  });

  it('refunds an approved payment in MP and publishes payment.refunded', async () => {
    const p = await payments.create(
      new Payment({
        serviceOrderId: 'so-1',
        quoteId: 'q-1',
        amountCents: 13000,
        mpPaymentId: 'fake-mp-1',
        status: PaymentStatus.Approved,
      }),
    );
    const refundSpy = jest.spyOn(mp, 'refundPayment');

    await useCase.execute({ serviceOrderId: 'so-1', paymentId: p.id! }, 'corr-1');

    expect(refundSpy).toHaveBeenCalledWith('fake-mp-1');
    expect((await payments.findById(p.id!))!.status).toBe(PaymentStatus.Refunded);
    const refunded = bus.publishedOfType(Events.PaymentRefunded);
    expect(refunded).toHaveLength(1);
    expect(refunded[0].payload).toMatchObject({ serviceOrderId: 'so-1', paymentId: p.id });
  });

  it('is a no-op (but no throw) when payment does not exist', async () => {
    await expect(
      useCase.execute({ serviceOrderId: 'so-1', paymentId: 'ghost' }),
    ).resolves.toBeUndefined();
    expect(bus.published).toHaveLength(0);
  });

  it('re-emits refunded (idempotent) without calling MP again when already Refunded', async () => {
    const p = await payments.create(
      new Payment({
        serviceOrderId: 'so-1',
        quoteId: 'q-1',
        amountCents: 13000,
        mpPaymentId: 'fake-mp-1',
        status: PaymentStatus.Refunded,
      }),
    );
    const refundSpy = jest.spyOn(mp, 'refundPayment');
    await useCase.execute({ serviceOrderId: 'so-1', paymentId: p.id! });
    expect(refundSpy).not.toHaveBeenCalled();
    expect(bus.publishedOfType(Events.PaymentRefunded)).toHaveLength(1);
  });

  it('refunds a pending payment without mpPaymentId (no MP call)', async () => {
    const p = await payments.create(
      new Payment({ serviceOrderId: 'so-1', quoteId: 'q-1', amountCents: 13000 }),
    );
    const refundSpy = jest.spyOn(mp, 'refundPayment');
    await useCase.execute({ serviceOrderId: 'so-1', paymentId: p.id! });
    expect(refundSpy).not.toHaveBeenCalled();
    expect((await payments.findById(p.id!))!.status).toBe(PaymentStatus.Refunded);
  });
});
