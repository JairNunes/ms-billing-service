import { QuoteStatus } from '@/domain/quote/quote-status.enum';
import { Quote } from '@/domain/quote/quote.entity';
import { InMemoryQuoteRepository } from '../testing/in-memory-repositories';
import { CancelQuoteUseCase } from './cancel-quote.use-case';

describe('CancelQuoteUseCase', () => {
  let quotes: InMemoryQuoteRepository;
  let useCase: CancelQuoteUseCase;

  beforeEach(() => {
    quotes = new InMemoryQuoteRepository();
    useCase = new CancelQuoteUseCase(quotes);
  });

  it('cancels an existing quote', async () => {
    const q = await quotes.create(
      new Quote({
        serviceOrderId: 'so-1',
        items: [{ description: 'x', quantity: 1, unitCents: 100 }],
      }),
    );
    await useCase.execute({ serviceOrderId: 'so-1', quoteId: q.id! });
    expect((await quotes.findById(q.id!))!.status).toBe(QuoteStatus.Cancelled);
  });

  it('is a no-op when the quote does not exist', async () => {
    await expect(
      useCase.execute({ serviceOrderId: 'so-1', quoteId: 'ghost' }),
    ).resolves.toBeUndefined();
  });

  it('is idempotent when called twice', async () => {
    const q = await quotes.create(
      new Quote({
        serviceOrderId: 'so-1',
        items: [{ description: 'x', quantity: 1, unitCents: 100 }],
      }),
    );
    await useCase.execute({ serviceOrderId: 'so-1', quoteId: q.id! });
    await useCase.execute({ serviceOrderId: 'so-1', quoteId: q.id! });
    expect((await quotes.findById(q.id!))!.status).toBe(QuoteStatus.Cancelled);
  });
});
