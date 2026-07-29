import { v4 as uuid } from 'uuid';
import { IPaymentRepository } from '@/application/ports/payment.repository.interface';
import { IProcessedMessageRepository } from '@/application/ports/processed-message.repository.interface';
import { IQuoteRepository } from '@/application/ports/quote.repository.interface';
import { Payment } from '@/domain/payment/payment.entity';
import { Quote } from '@/domain/quote/quote.entity';

export class InMemoryQuoteRepository implements IQuoteRepository {
  readonly store = new Map<string, Quote>();

  async create(quote: Quote): Promise<Quote> {
    const id = quote.id ?? uuid();
    const saved = new Quote({ ...quote, id });
    this.store.set(id, saved);
    return new Quote({ ...saved, id });
  }

  async findById(id: string): Promise<Quote | null> {
    const q = this.store.get(id);
    return q ? new Quote({ ...q }) : null;
  }

  async findByServiceOrderId(serviceOrderId: string): Promise<Quote[]> {
    return [...this.store.values()].filter((q) => q.serviceOrderId === serviceOrderId);
  }

  async save(quote: Quote): Promise<Quote> {
    this.store.set(quote.id!, new Quote({ ...quote }));
    return new Quote({ ...quote });
  }
}

export class InMemoryPaymentRepository implements IPaymentRepository {
  readonly store = new Map<string, Payment>();

  async create(payment: Payment): Promise<Payment> {
    const id = payment.id ?? uuid();
    const saved = new Payment({ ...payment, id });
    this.store.set(id, saved);
    return new Payment({ ...saved, id });
  }

  async findById(id: string): Promise<Payment | null> {
    const p = this.store.get(id);
    return p ? new Payment({ ...p }) : null;
  }

  async findByMpPaymentId(mpPaymentId: string): Promise<Payment | null> {
    const p = [...this.store.values()].find((x) => x.mpPaymentId === mpPaymentId);
    return p ? new Payment({ ...p }) : null;
  }

  async findByServiceOrderId(serviceOrderId: string): Promise<Payment[]> {
    return [...this.store.values()].filter((p) => p.serviceOrderId === serviceOrderId);
  }

  async save(payment: Payment): Promise<Payment> {
    this.store.set(payment.id!, new Payment({ ...payment }));
    return new Payment({ ...payment });
  }
}

export class InMemoryProcessedMessageRepository implements IProcessedMessageRepository {
  readonly seen = new Set<string>();

  async wasProcessed(messageId: string): Promise<boolean> {
    return this.seen.has(messageId);
  }

  async markProcessed(messageId: string, _type: string): Promise<void> {
    this.seen.add(messageId);
  }
}
