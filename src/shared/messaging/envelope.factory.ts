import { v4 as uuid } from 'uuid';
import { MessageEnvelope, MessageType } from './contracts';

export function buildEnvelope<T>(
  type: MessageType,
  sagaId: string,
  payload: T,
  correlationId?: string,
): MessageEnvelope<T> {
  return {
    messageId: uuid(),
    sagaId,
    correlationId: correlationId || uuid(),
    type,
    occurredAt: new Date().toISOString(),
    source: 'billing-service',
    payload,
  };
}
