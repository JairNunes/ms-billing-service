import { Events, MessageEnvelope } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { InMemoryMessaging } from './in-memory-messaging';

describe('InMemoryMessaging', () => {
  let bus: InMemoryMessaging;

  beforeEach(() => {
    bus = new InMemoryMessaging();
  });

  it('publish records the envelope and publishedOfType filters', async () => {
    await bus.publish(buildEnvelope(Events.QuoteGenerated, 'so-1', { a: 1 }));
    await bus.publish(buildEnvelope(Events.QuoteFailed, 'so-1', { b: 2 }));
    expect(bus.published).toHaveLength(2);
    expect(bus.publishedOfType(Events.QuoteGenerated)).toHaveLength(1);
  });

  it('dispatch invokes all subscribed handlers for the type', async () => {
    const calls: string[] = [];
    bus.subscribe(Events.QuoteGenerated, async () => {
      calls.push('h1');
    });
    bus.subscribe(Events.QuoteGenerated, async () => {
      calls.push('h2');
    });
    await bus.dispatch(buildEnvelope(Events.QuoteGenerated, 'so-1', {}) as MessageEnvelope);
    expect(calls).toEqual(['h1', 'h2']);
  });

  it('dispatch to a type with no handlers is a no-op', async () => {
    await expect(
      bus.dispatch(buildEnvelope(Events.PaymentApproved, 'so-1', {}) as MessageEnvelope),
    ).resolves.toBeUndefined();
  });

  it('start/stop resolve and reset clears the buffer', async () => {
    await bus.start();
    await bus.stop();
    await bus.publish(buildEnvelope(Events.QuoteGenerated, 'so-1', {}));
    bus.reset();
    expect(bus.published).toHaveLength(0);
  });
});
