import { setWorldConstructor, World, IWorldOptions } from '@cucumber/cucumber';
import { BillingCommandHandler } from '@/application/handlers/billing-command.handler';
import {
  InMemoryPaymentRepository,
  InMemoryProcessedMessageRepository,
  InMemoryQuoteRepository,
} from '@/application/testing/in-memory-repositories';
import { CancelQuoteUseCase } from '@/application/use-cases/cancel-quote.use-case';
import { ConfirmPaymentUseCase } from '@/application/use-cases/confirm-payment.use-case';
import { CreatePaymentUseCase } from '@/application/use-cases/create-payment.use-case';
import { GenerateQuoteUseCase } from '@/application/use-cases/generate-quote.use-case';
import { RefundPaymentUseCase } from '@/application/use-cases/refund-payment.use-case';
import { FakeMercadoPagoGateway } from '@/infrastructure/mercadopago/fake-mercado-pago.gateway';
import { InMemoryMessaging } from '@/infrastructure/messaging/in-memory-messaging';

/**
 * World do Cucumber: monta o Billing inteiro com infra em memória (sem Postgres/AWS/MP real),
 * exatamente como nos testes de unidade. Expõe o bus (eventos publicados), os repos e o
 * gateway fake para os steps inspecionarem o resultado.
 */
export class BillingWorld extends World {
  readonly bus = new InMemoryMessaging();
  readonly quotes = new InMemoryQuoteRepository();
  readonly payments = new InMemoryPaymentRepository();
  readonly processed = new InMemoryProcessedMessageRepository();
  readonly mp = new FakeMercadoPagoGateway();

  readonly confirmPayment = new ConfirmPaymentUseCase(this.payments, this.mp, this.bus);
  readonly handler: BillingCommandHandler;

  serviceOrderId = '';
  private paymentId = '';

  setPaymentId(id: string) {
    this.paymentId = id;
  }

  getPaymentId(): string {
    return this.paymentId;
  }

  constructor(options: IWorldOptions) {
    super(options);
    this.handler = new BillingCommandHandler(
      this.bus,
      this.processed,
      new GenerateQuoteUseCase(this.quotes, this.bus),
      new CreatePaymentUseCase(this.payments, this.mp, this.bus),
      new CancelQuoteUseCase(this.quotes),
      new RefundPaymentUseCase(this.payments, this.mp, this.bus),
    );
    this.handler.onModuleInit();
  }
}

setWorldConstructor(BillingWorld);
