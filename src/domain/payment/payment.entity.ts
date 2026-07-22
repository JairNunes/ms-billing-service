import { ValidationError } from '@/shared/errors/domain.error';
import { PaymentStatus } from './payment-status.enum';

export interface PaymentProps {
  id?: string;
  serviceOrderId: string;
  quoteId: string;
  amountCents: number;
  mpPaymentId?: string | null;
  status?: PaymentStatus;
}

export class Payment {
  id?: string;
  serviceOrderId: string;
  quoteId: string;
  amountCents: number;
  mpPaymentId?: string | null;
  status: PaymentStatus;

  constructor(props: PaymentProps) {
    if (typeof props.amountCents !== 'number' || props.amountCents <= 0) {
      throw new ValidationError('Payment amountCents must be > 0');
    }
    this.id = props.id;
    this.serviceOrderId = props.serviceOrderId;
    this.quoteId = props.quoteId;
    this.amountCents = props.amountCents;
    this.mpPaymentId = props.mpPaymentId ?? null;
    this.status = props.status ?? PaymentStatus.Pending;
  }

  approve(): void {
    if (this.status === PaymentStatus.Approved) return;
    if (this.status !== PaymentStatus.Pending) {
      throw new ValidationError(`Cannot approve payment in status ${this.status}`);
    }
    this.status = PaymentStatus.Approved;
  }

  fail(): void {
    if (this.status === PaymentStatus.Failed) return;
    if (this.status === PaymentStatus.Refunded || this.status === PaymentStatus.Approved) {
      throw new ValidationError(`Cannot fail payment in status ${this.status}`);
    }
    this.status = PaymentStatus.Failed;
  }

  refund(): void {
    if (this.status === PaymentStatus.Refunded) return;
    if (this.status !== PaymentStatus.Approved && this.status !== PaymentStatus.Pending) {
      throw new ValidationError(`Cannot refund payment in status ${this.status}`);
    }
    this.status = PaymentStatus.Refunded;
  }
}
