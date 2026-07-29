import { Module } from '@nestjs/common';
import { BillingCommandHandler } from './handlers/billing-command.handler';
import { CancelQuoteUseCase } from './use-cases/cancel-quote.use-case';
import { ConfirmPaymentUseCase } from './use-cases/confirm-payment.use-case';
import { CreatePaymentUseCase } from './use-cases/create-payment.use-case';
import { GenerateQuoteUseCase } from './use-cases/generate-quote.use-case';
import { RefundPaymentUseCase } from './use-cases/refund-payment.use-case';

@Module({
  providers: [
    GenerateQuoteUseCase,
    CreatePaymentUseCase,
    ConfirmPaymentUseCase,
    CancelQuoteUseCase,
    RefundPaymentUseCase,
    BillingCommandHandler,
  ],
  exports: [
    GenerateQuoteUseCase,
    CreatePaymentUseCase,
    ConfirmPaymentUseCase,
    CancelQuoteUseCase,
    RefundPaymentUseCase,
  ],
})
export class ApplicationModule {}
