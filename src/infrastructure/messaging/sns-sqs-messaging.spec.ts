import { Events } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { SnsSqsMessaging } from './sns-sqs-messaging';

/**
 * Testamos publish/dispatch/parsing sem iniciar o loop de long-polling real (evita timers
 * pendentes e sockets AWS). Os clients SNS/SQS internos têm o método `send` substituído.
 */
describe('SnsSqsMessaging', () => {
  const config = {
    region: 'us-east-1',
    endpoint: 'http://localhost:4566',
    topicArn: 'arn:topic',
    queueUrl: 'http://q',
  };

  function makeBus() {
    const bus = new SnsSqsMessaging(config);
    const snsSend = jest.fn().mockResolvedValue({});
    const sqsSend = jest.fn().mockResolvedValue({ Messages: [] });
    // troca o send dos clients internos
    (bus as any).sns.send = snsSend;
    (bus as any).sqs.send = sqsSend;
    return { bus, snsSend, sqsSend };
  }

  it('publish sends a PublishCommand with the serialized envelope', async () => {
    const { bus, snsSend } = makeBus();
    const env = buildEnvelope(Events.QuoteGenerated, 'so-1', { amountCents: 100 });
    await bus.publish(env);
    expect(snsSend).toHaveBeenCalledTimes(1);
    const cmd = snsSend.mock.calls[0][0] as any;
    expect(cmd.input.TopicArn).toBe('arn:topic');
    expect(JSON.parse(cmd.input.Message).type).toBe(Events.QuoteGenerated);
  });

  it('dispatch of a raw envelope invokes the subscribed handler', async () => {
    const { bus } = makeBus();
    const handler = jest.fn().mockResolvedValue(undefined);
    bus.subscribe(Events.PaymentApproved, handler);
    await bus.dispatch(buildEnvelope(Events.PaymentApproved, 'so-1', {}));
    expect(handler).toHaveBeenCalled();
  });

  it('handleRaw unwraps an SNS-wrapped message and dispatches it', async () => {
    const { bus } = makeBus();
    const handler = jest.fn().mockResolvedValue(undefined);
    bus.subscribe(Events.QuoteGenerated, handler);
    const env = buildEnvelope(Events.QuoteGenerated, 'so-1', {});
    await (bus as any).handleRaw(JSON.stringify({ Message: JSON.stringify(env) }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('handleRaw handles a plain (non-wrapped) envelope', async () => {
    const { bus } = makeBus();
    const handler = jest.fn().mockResolvedValue(undefined);
    bus.subscribe(Events.QuoteFailed, handler);
    await (bus as any).handleRaw(JSON.stringify(buildEnvelope(Events.QuoteFailed, 'so-1', {})));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('handleRaw tolerates bad JSON and empty body without throwing', async () => {
    const { bus } = makeBus();
    await expect((bus as any).handleRaw('not-json')).resolves.toBeUndefined();
    await expect((bus as any).handleRaw(undefined)).resolves.toBeUndefined();
  });

  it('poll loop receives, dispatches and deletes one message, then stops', async () => {
    const { bus, sqsSend } = makeBus();
    const env = buildEnvelope(Events.QuoteGenerated, 'so-1', {});
    const handler = jest.fn().mockImplementation(async () => {
      await bus.stop(); // para o loop após a 1a mensagem
    });
    bus.subscribe(Events.QuoteGenerated, handler);

    sqsSend
      .mockResolvedValueOnce({
        Messages: [{ Body: JSON.stringify({ Message: JSON.stringify(env) }), ReceiptHandle: 'r1' }],
      })
      .mockResolvedValue({ Messages: [] });

    await bus.start();
    // start dispara o loop sem await; damos um tick para ele processar
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    expect(handler).toHaveBeenCalledTimes(1);
    // receive + delete
    const cmdNames = sqsSend.mock.calls.map((c: any[]) => c[0].constructor.name);
    expect(cmdNames).toContain('ReceiveMessageCommand');
    expect(cmdNames).toContain('DeleteMessageCommand');
  });

  it('poll loop logs and continues on a receive error', async () => {
    const { bus, sqsSend } = makeBus();
    let calls = 0;
    sqsSend.mockImplementation(async () => {
      calls += 1;
      if (calls === 1) throw new Error('sqs boom');
      await bus.stop();
      return { Messages: [] };
    });
    await bus.start();
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    expect(calls).toBeGreaterThanOrEqual(1);
  });
});
