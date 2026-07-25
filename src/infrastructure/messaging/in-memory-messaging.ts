import { Injectable, Logger } from '@nestjs/common';
import { MessageEnvelope, MessageType } from '@/shared/messaging/contracts';
import {
  MessageConsumer,
  MessageHandler,
  MessagePublisher,
} from '@/shared/messaging/message-publisher.port';

@Injectable()
export class InMemoryMessaging implements MessagePublisher, MessageConsumer {
  private readonly logger = new Logger(InMemoryMessaging.name);
  private readonly handlers = new Map<MessageType, MessageHandler[]>();
  readonly published: MessageEnvelope[] = [];

  async publish<T>(envelope: MessageEnvelope<T>): Promise<void> {
    this.published.push(envelope as MessageEnvelope);
    this.logger.log(
      { type: envelope.type, sagaId: envelope.sagaId, correlationId: envelope.correlationId },
      'event.published',
    );
  }

  subscribe(type: MessageType, handler: MessageHandler): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler);
    this.handlers.set(type, list);
  }

  async dispatch(envelope: MessageEnvelope): Promise<void> {
    const list = this.handlers.get(envelope.type) ?? [];
    for (const handler of list) {
      await handler(envelope);
    }
  }

  async start(): Promise<void> {}

  async stop(): Promise<void> {}

  publishedOfType(type: MessageType): MessageEnvelope[] {
    return this.published.filter((e) => e.type === type);
  }

  reset(): void {
    this.published.length = 0;
  }
}
