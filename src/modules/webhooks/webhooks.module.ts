import { Module } from '@nestjs/common';
import { ApplicationModule } from '@/application/application.module';
import { WebhooksController } from './webhooks.controller';

@Module({
  imports: [ApplicationModule],
  controllers: [WebhooksController],
})
export class WebhooksModule {}
