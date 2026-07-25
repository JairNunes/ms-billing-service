import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { Payment } from '@/domain/payment/payment.entity';
import { FakeMercadoPagoGateway } from '@/infrastructure/mercadopago/fake-mercado-pago.gateway';
import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';
import { NotFoundError } from '@/shared/errors/domain.error';
import { Events } from '@/shared/messaging/contracts';
import { InMemoryPaymentRepository } from '../testing/in-memory-repositories';
import { ConfirmPaymentUseCase } from './confirm-payment.use-case';

describe('ConfirmPaymentUseCase', () => {
  let payments: InMemoryPaymentRepository;
  let mp: FakeMercadoPagoGateway;
  let bus: InMemoryMessaging;
  let useCase: ConfirmPaymentUseCase;

  beforeEach(() => {
    payments = new InMemoryPaymentRepository();
    mp = new FakeMercadoPagoGateway();
    bus = new InMemoryMessaging();
    useCase = new ConfirmPaymentUseCase(payments, mp, bus);
  });

  async function seedPending(mpPaymentId = 'fake-mp-1') {
    return payments.create(
      new Payment({ serviceOrderId: 'so-1', quoteId: 'q-1', amountCents: 13000, mpPaymentId }),
    );
  }

  it('byMpPaymentId: approves and publishes payment.approved', async () => {
    const p = await seedPending();
    mp.setStatus('fake-mp-1', 'approved');

    await useCase.byMpPaymentId('fake-mp-1', 'corr-1');

    const approved = bus.publishedOfType(Events.PaymentApproved);
    expect(approved).toHaveLength(1);
    expect(approved[0].payload).toMatchObject({
      serviceOrderId: 'so-1',
      paymentId: p.id,
      amountCents: 13000,
    });
    expect((await payments.findById(p.id!))!.status).toBe(PaymentStatus.Approved);
  });

  it('byMpPaymentId: rejects and publishes payment.failed', async () => {
    await seedPending();
    mp.setStatus('fake-mp-1', 'rejected');
    await useCase.byMpPaymentId('fake-mp-1');
    expect(bus.publishedOfType(Events.PaymentFailed)).toHaveLength(1);
  });

  it('byMpPaymentId: pending status is a no-op', async () => {
    await seedPending();
    mp.setStatus('fake-mp-1', 'pending');
    await useCase.byMpPaymentId('fake-mp-1');
    expect(bus.published).toHaveLength(0);
  });

  it('approval is idempotent (no duplicate event)', async () => {
    await seedPending();
    mp.setStatus('fake-mp-1', 'approved');
    await useCase.byMpPaymentId('fake-mp-1');
    await useCase.byMpPaymentId('fake-mp-1');
    expect(bus.publishedOfType(Events.PaymentApproved)).toHaveLength(1);
  });

  it('rejection is idempotent (no duplicate event)', async () => {
    await seedPending();
    mp.setStatus('fake-mp-1', 'rejected');
    await useCase.byMpPaymentId('fake-mp-1');
    await useCase.byMpPaymentId('fake-mp-1');
    expect(bus.publishedOfType(Events.PaymentFailed)).toHaveLength(1);
  });

  it('byMpPaymentId throws NotFound when payment is unknown', async () => {
    await expect(useCase.byMpPaymentId('ghost')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('byPaymentId simulates approval without hitting the gateway', async () => {
    const p = await seedPending();
    await useCase.byPaymentId(p.id!, 'approved');
    expect(bus.publishedOfType(Events.PaymentApproved)).toHaveLength(1);
  });

  it('byPaymentId throws NotFound when payment is unknown', async () => {
    await expect(useCase.byPaymentId('ghost', 'approved')).rejects.toBeInstanceOf(NotFoundError);
  });
});
