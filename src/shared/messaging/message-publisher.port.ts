import { MessageEnvelope, MessageType } from './contracts';

export interface MessagePublisher {
  publish<T>(envelope: MessageEnvelope<T>): Promise<void>;
}

export type MessageHandler = (envelope: MessageEnvelope) => Promise<void>;

export interface MessageConsumer {
  subscribe(type: MessageType, handler: MessageHandler): void;
  dispatch(envelope: MessageEnvelope): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
}
