import { Test } from '@nestjs/testing';
import { MESSAGE_CONSUMER, MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { InMemoryMessaging } from './in-memory-messaging';
import { MessagingModule } from './messaging.module';
import { SnsSqsMessaging } from './sns-sqs-messaging';

describe('MessagingModule provider factory', () => {
  const orig = process.env.MESSAGING_DRIVER;
  afterEach(() => {
    process.env.MESSAGING_DRIVER = orig;
  });

  it('binds publisher and consumer to the in-memory impl by default', async () => {
    process.env.MESSAGING_DRIVER = 'inmemory';
    const moduleRef = await Test.createTestingModule({ imports: [MessagingModule] }).compile();
    const pub = moduleRef.get(MESSAGE_PUBLISHER);
    const con = moduleRef.get(MESSAGE_CONSUMER);
    expect(pub).toBeInstanceOf(InMemoryMessaging);
    expect(pub).toBe(con); // mesmo objeto para os dois tokens
    await moduleRef.close();
  });

  it('binds to the SNS/SQS impl when MESSAGING_DRIVER=awssqs', async () => {
    process.env.MESSAGING_DRIVER = 'awssqs';
    const moduleRef = await Test.createTestingModule({ imports: [MessagingModule] }).compile();
    expect(moduleRef.get(MESSAGE_PUBLISHER)).toBeInstanceOf(SnsSqsMessaging);
    await moduleRef.close();
  });
});
