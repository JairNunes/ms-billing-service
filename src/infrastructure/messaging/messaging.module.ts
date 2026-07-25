import { Global, Module } from '@nestjs/common';
import { MESSAGE_CONSUMER, MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { loadAppConfig } from '../config/app-config';
import { InMemoryMessaging } from './in-memory-messaging';
import { MessagingBootstrapService } from './messaging-bootstrap.service';
import { SnsSqsMessaging } from './sns-sqs-messaging';

const messagingProvider = {
  provide: 'MESSAGING_IMPL',
  useFactory: () => {
    const cfg = loadAppConfig();
    if (cfg.messagingDriver === 'awssqs') {
      return new SnsSqsMessaging({
        region: cfg.aws.region,
        endpoint: cfg.aws.endpoint,
        topicArn: cfg.aws.topicArn,
        queueUrl: cfg.aws.queueUrl,
      });
    }
    return new InMemoryMessaging();
  },
};

@Global()
@Module({
  providers: [
    messagingProvider,
    { provide: MESSAGE_PUBLISHER, useExisting: 'MESSAGING_IMPL' },
    { provide: MESSAGE_CONSUMER, useExisting: 'MESSAGING_IMPL' },
    MessagingBootstrapService,
  ],
  exports: [MESSAGE_PUBLISHER, MESSAGE_CONSUMER, 'MESSAGING_IMPL'],
})
export class MessagingModule {}
