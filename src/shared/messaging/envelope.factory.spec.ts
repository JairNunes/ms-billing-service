import { Events } from './contracts';
import { buildEnvelope } from './envelope.factory';

describe('buildEnvelope', () => {
  it('builds a well-formed envelope from billing-service', () => {
    const env = buildEnvelope(Events.QuoteGenerated, 'so-1', { amountCents: 100 }, 'corr-1');
    expect(env.source).toBe('billing-service');
    expect(env.sagaId).toBe('so-1');
    expect(env.type).toBe(Events.QuoteGenerated);
    expect(env.correlationId).toBe('corr-1');
    expect(env.messageId).toBeDefined();
    expect(() => new Date(env.occurredAt).toISOString()).not.toThrow();
  });

  it('generates a correlationId when none is provided', () => {
    const env = buildEnvelope(Events.QuoteFailed, 'so-2', {});
    expect(env.correlationId).toBeDefined();
    expect(env.correlationId.length).toBeGreaterThan(0);
  });
});
