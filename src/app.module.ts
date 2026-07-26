import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApplicationModule } from './application/application.module';
import { MercadoPagoModule } from './infrastructure/mercadopago/mercadopago.module';
import { MessagingModule } from './infrastructure/messaging/messaging.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { RepositoriesModule } from './infrastructure/repositories/repositories.module';
import { HealthModule } from './modules/health/health.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RepositoriesModule,
    MessagingModule,
    MercadoPagoModule,
    ApplicationModule,
    QuotesModule,
    PaymentsModule,
    WebhooksModule,
    HealthModule,
  ],
})
export class AppModule {}
