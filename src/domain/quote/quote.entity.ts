import { ValidationError } from '@/shared/errors/domain.error';
import { QuoteItem } from '@/shared/messaging/contracts';
import { QuoteStatus } from './quote-status.enum';

export interface QuoteProps {
  id?: string;
  serviceOrderId: string;
  items: QuoteItem[];
  amountCents?: number;
  status?: QuoteStatus;
}

export class Quote {
  id?: string;
  serviceOrderId: string;
  items: QuoteItem[];
  amountCents: number;
  status: QuoteStatus;

  constructor(props: QuoteProps) {
    this.id = props.id;
    this.serviceOrderId = props.serviceOrderId;
    this.items = props.items;
    this.status = props.status ?? QuoteStatus.Pending;
    this.amountCents = props.amountCents ?? Quote.computeAmount(props.items);
  }

  static computeAmount(items: QuoteItem[]): number {
    if (!Array.isArray(items) || items.length === 0) {
      throw new ValidationError('Quote must have at least one item');
    }
    let total = 0;
    for (const item of items) {
      if (
        !item ||
        typeof item.quantity !== 'number' ||
        typeof item.unitCents !== 'number' ||
        item.quantity <= 0 ||
        item.unitCents <= 0
      ) {
        throw new ValidationError('Invalid quote item: quantity and unitCents must be > 0');
      }
      total += item.quantity * item.unitCents;
    }
    return total;
  }

  cancel(): void {
    if (this.status === QuoteStatus.Cancelled) {
      return;
    }
    this.status = QuoteStatus.Cancelled;
  }

  approve(): void {
    if (this.status === QuoteStatus.Approved) {
      return;
    }
    if (this.status === QuoteStatus.Cancelled) {
      throw new ValidationError('Cannot approve a cancelled quote');
    }
    this.status = QuoteStatus.Approved;
  }
}
