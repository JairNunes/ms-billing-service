import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { Injectable, Logger } from '@nestjs/common';
import { MessageEnvelope, MessageType } from '@/shared/messaging/contracts';
import {
  MessageConsumer,
  MessageHandler,
  MessagePublisher,
} from '@/shared/messaging/message-publisher.port';

export interface SnsSqsConfig {
  region: string;
  endpoint?: string;
  topicArn: string;
  queueUrl: string;
}

@Injectable()
export class SnsSqsMessaging implements MessagePublisher, MessageConsumer {
  private readonly logger = new Logger(SnsSqsMessaging.name);
  private readonly sns: SNSClient;
  private readonly sqs: SQSClient;
  private readonly handlers = new Map<MessageType, MessageHandler[]>();
  private running = false;

  constructor(private readonly config: SnsSqsConfig) {
    const common = {
      region: config.region,
      ...(config.endpoint ? { endpoint: config.endpoint } : {}),
    };
    this.sns = new SNSClient(common);
    this.sqs = new SQSClient(common);
  }

  async publish<T>(envelope: MessageEnvelope<T>): Promise<void> {
    await this.sns.send(
      new PublishCommand({
        TopicArn: this.config.topicArn,
        Message: JSON.stringify(envelope),
        MessageAttributes: {
          type: { DataType: 'String', StringValue: envelope.type },
        },
      }),
    );
    this.logger.log(
      { type: envelope.type, sagaId: envelope.sagaId, correlationId: envelope.correlationId },
      'event.published.sns',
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

  async start(): Promise<void> {
    this.running = true;
    void this.pollLoop();
  }

  async stop(): Promise<void> {
    this.running = false;
  }

  private async pollLoop(): Promise<void> {
    while (this.running) {
      try {
        const res = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.config.queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 5,
          }),
        );
        for (const msg of res.Messages ?? []) {
          await this.handleRaw(msg.Body);
          if (msg.ReceiptHandle) {
            await this.sqs.send(
              new DeleteMessageCommand({
                QueueUrl: this.config.queueUrl,
                ReceiptHandle: msg.ReceiptHandle,
              }),
            );
          }
        }
      } catch (err) {
        this.logger.error({ err: (err as Error).message }, 'sqs.poll.error');
      }
    }
  }

  /** Desembrulha o envelope: SNS→SQS entrega {Message: "<json>"}; SQS puro entrega o json direto. */
  private async handleRaw(body?: string): Promise<void> {
    if (!body) return;
    let envelope: MessageEnvelope;
    try {
      const parsed = JSON.parse(body);
      envelope = typeof parsed.Message === 'string' ? JSON.parse(parsed.Message) : parsed;
    } catch (err) {
      this.logger.error({ err: (err as Error).message, body }, 'sqs.parse.error');
      return;
    }
    await this.dispatch(envelope);
  }
}
