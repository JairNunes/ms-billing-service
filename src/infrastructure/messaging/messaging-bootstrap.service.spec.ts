import { MessageConsumer } from '@/shared/messaging/message-publisher.port';
import { MessagingBootstrapService } from './messaging-bootstrap.service';

describe('MessagingBootstrapService', () => {
  it('starts the consumer on bootstrap and stops it on destroy', async () => {
    const consumer: MessageConsumer = {
      subscribe: jest.fn(),
      dispatch: jest.fn(),
      start: jest.fn().mockResolvedValue(undefined),
      stop: jest.fn().mockResolvedValue(undefined),
    };
    const svc = new MessagingBootstrapService(consumer);
    await svc.onApplicationBootstrap();
    expect(consumer.start).toHaveBeenCalledTimes(1);
    await svc.onModuleDestroy();
    expect(consumer.stop).toHaveBeenCalledTimes(1);
  });
});
