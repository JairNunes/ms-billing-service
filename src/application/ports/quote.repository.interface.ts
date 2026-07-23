import { Quote } from '@/domain/quote/quote.entity';

export interface IQuoteRepository {
  create(quote: Quote): Promise<Quote>;
  findById(id: string): Promise<Quote | null>;
  findByServiceOrderId(serviceOrderId: string): Promise<Quote[]>;
  save(quote: Quote): Promise<Quote>;
}
