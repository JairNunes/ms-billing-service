import { Inject, Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { MessageConsumer } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_CONSUMER } from '@/shared/messaging/messaging.tokens';

/**
 * Inicia o consumo só no OnApplicationBootstrap — depois que os handlers já se inscreveram
 * no OnModuleInit, senão o poller começaria antes de haver quem receba as mensagens.
 */
@Injectable()
export class MessagingBootstrapService implements OnApplicationBootstrap, OnModuleDestroy {
  constructor(@Inject(MESSAGE_CONSUMER) private readonly consumer: MessageConsumer) {}

  async onApplicationBootstrap() {
    await this.consumer.start();
  }

  async onModuleDestroy() {
    await this.consumer.stop();
  }
}
