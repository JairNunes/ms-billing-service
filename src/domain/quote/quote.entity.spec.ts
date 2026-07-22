import { ValidationError } from '@/shared/errors/domain.error';
import { QuoteStatus } from './quote-status.enum';
import { Quote } from './quote.entity';

describe('Quote entity', () => {
  const items = [
    { description: 'Óleo', quantity: 2, unitCents: 5000 },
    { description: 'Filtro', quantity: 1, unitCents: 3000 },
  ];

  it('computes amountCents by summing items', () => {
    const quote = new Quote({ serviceOrderId: 'so-1', items });
    expect(quote.amountCents).toBe(2 * 5000 + 3000);
    expect(quote.status).toBe(QuoteStatus.Pending);
  });

  it('throws on empty items', () => {
    expect(() => new Quote({ serviceOrderId: 'so-1', items: [] })).toThrow(ValidationError);
  });

  it('throws on invalid item (quantity <= 0)', () => {
    expect(
      () =>
        new Quote({
          serviceOrderId: 'so-1',
          items: [{ description: 'x', quantity: 0, unitCents: 100 }],
        }),
    ).toThrow(ValidationError);
  });

  it('throws on invalid item (unitCents <= 0)', () => {
    expect(() => Quote.computeAmount([{ description: 'x', quantity: 1, unitCents: 0 }])).toThrow(
      ValidationError,
    );
  });

  it('throws when items is not an array', () => {
    expect(() => Quote.computeAmount(null as any)).toThrow(ValidationError);
  });

  it('cancel() is idempotent', () => {
    const quote = new Quote({ serviceOrderId: 'so-1', items });
    quote.cancel();
    expect(quote.status).toBe(QuoteStatus.Cancelled);
    quote.cancel();
    expect(quote.status).toBe(QuoteStatus.Cancelled);
  });

  it('approve() moves Pending → Approved and is idempotent', () => {
    const quote = new Quote({ serviceOrderId: 'so-1', items });
    quote.approve();
    expect(quote.status).toBe(QuoteStatus.Approved);
    quote.approve();
    expect(quote.status).toBe(QuoteStatus.Approved);
  });

  it('approve() throws on a cancelled quote', () => {
    const quote = new Quote({ serviceOrderId: 'so-1', items });
    quote.cancel();
    expect(() => quote.approve()).toThrow(ValidationError);
  });

  it('respects a provided amountCents/status override', () => {
    const quote = new Quote({
      serviceOrderId: 'so-1',
      items,
      amountCents: 999,
      status: QuoteStatus.Approved,
    });
    expect(quote.amountCents).toBe(999);
    expect(quote.status).toBe(QuoteStatus.Approved);
  });
});
