import { ValidationError } from '@/shared/errors/domain.error';
import { PaymentStatus } from './payment-status.enum';
import { Payment } from './payment.entity';

describe('Payment entity', () => {
  const base = { serviceOrderId: 'so-1', quoteId: 'q-1', amountCents: 13000 };

  it('starts Pending with mpPaymentId null by default', () => {
    const p = new Payment(base);
    expect(p.status).toBe(PaymentStatus.Pending);
    expect(p.mpPaymentId).toBeNull();
  });

  it('throws when amountCents <= 0', () => {
    expect(() => new Payment({ ...base, amountCents: 0 })).toThrow(ValidationError);
  });

  it('approve() moves Pending → Approved and is idempotent', () => {
    const p = new Payment(base);
    p.approve();
    expect(p.status).toBe(PaymentStatus.Approved);
    p.approve();
    expect(p.status).toBe(PaymentStatus.Approved);
  });

  it('approve() throws when not Pending', () => {
    const p = new Payment({ ...base, status: PaymentStatus.Failed });
    expect(() => p.approve()).toThrow(ValidationError);
  });

  it('fail() moves Pending → Failed and is idempotent', () => {
    const p = new Payment(base);
    p.fail();
    expect(p.status).toBe(PaymentStatus.Failed);
    p.fail();
    expect(p.status).toBe(PaymentStatus.Failed);
  });

  it('fail() throws when already Approved', () => {
    const p = new Payment({ ...base, status: PaymentStatus.Approved });
    expect(() => p.fail()).toThrow(ValidationError);
  });

  it('refund() from Approved → Refunded and is idempotent', () => {
    const p = new Payment({ ...base, status: PaymentStatus.Approved });
    p.refund();
    expect(p.status).toBe(PaymentStatus.Refunded);
    p.refund();
    expect(p.status).toBe(PaymentStatus.Refunded);
  });

  it('refund() allowed from Pending', () => {
    const p = new Payment(base);
    p.refund();
    expect(p.status).toBe(PaymentStatus.Refunded);
  });

  it('refund() throws from Failed', () => {
    const p = new Payment({ ...base, status: PaymentStatus.Failed });
    expect(() => p.refund()).toThrow(ValidationError);
  });
});
