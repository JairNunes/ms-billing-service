import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';
import { Events } from '@/shared/messaging/contracts';
import { InMemoryQuoteRepository } from '../testing/in-memory-repositories';
import { GenerateQuoteUseCase } from './generate-quote.use-case';

describe('GenerateQuoteUseCase', () => {
  let quotes: InMemoryQuoteRepository;
  let bus: InMemoryMessaging;
  let useCase: GenerateQuoteUseCase;

  beforeEach(() => {
    quotes = new InMemoryQuoteRepository();
    bus = new InMemoryMessaging();
    useCase = new GenerateQuoteUseCase(quotes, bus);
  });

  it('generates a quote and publishes quote.generated with the summed amount', async () => {
    await useCase.execute(
      {
        serviceOrderId: 'so-1',
        items: [
          { description: 'Óleo', quantity: 2, unitCents: 5000 },
          { description: 'Filtro', quantity: 1, unitCents: 3000 },
        ],
      },
      'corr-1',
    );

    const published = bus.publishedOfType(Events.QuoteGenerated);
    expect(published).toHaveLength(1);
    expect(published[0].payload).toMatchObject({ serviceOrderId: 'so-1', amountCents: 13000 });
    expect(published[0].correlationId).toBe('corr-1');
    expect(quotes.store.size).toBe(1);
  });

  it('publishes quote.failed when items are empty', async () => {
    await useCase.execute({ serviceOrderId: 'so-2', items: [] });

    expect(bus.publishedOfType(Events.QuoteGenerated)).toHaveLength(0);
    const failed = bus.publishedOfType(Events.QuoteFailed);
    expect(failed).toHaveLength(1);
    expect(failed[0].payload).toMatchObject({ serviceOrderId: 'so-2' });
    expect((failed[0].payload as any).reason).toMatch(/at least one item/i);
  });

  it('publishes quote.failed with generic reason on unexpected error', async () => {
    jest.spyOn(quotes, 'create').mockRejectedValueOnce(new Error('db down'));
    await useCase.execute({
      serviceOrderId: 'so-3',
      items: [{ description: 'x', quantity: 1, unitCents: 100 }],
    });
    const failed = bus.publishedOfType(Events.QuoteFailed);
    expect(failed).toHaveLength(1);
    expect((failed[0].payload as any).reason).toBe('Failed to generate quote');
  });
});
