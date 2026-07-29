import { Global, Module } from '@nestjs/common';
import {
  PAYMENT_REPOSITORY,
  PROCESSED_MESSAGE_REPOSITORY,
  QUOTE_REPOSITORY,
} from '@/application/ports/tokens';
import { PrismaPaymentRepository } from './prisma-payment.repository';
import { PrismaProcessedMessageRepository } from './prisma-processed-message.repository';
import { PrismaQuoteRepository } from './prisma-quote.repository';

@Global()
@Module({
  providers: [
    { provide: QUOTE_REPOSITORY, useClass: PrismaQuoteRepository },
    { provide: PAYMENT_REPOSITORY, useClass: PrismaPaymentRepository },
    { provide: PROCESSED_MESSAGE_REPOSITORY, useClass: PrismaProcessedMessageRepository },
  ],
  exports: [QUOTE_REPOSITORY, PAYMENT_REPOSITORY, PROCESSED_MESSAGE_REPOSITORY],
})
export class RepositoriesModule {}
