import { strict as assert } from 'assert';
import { DataTable, Given, Then, When } from '@cucumber/cucumber';
import { v4 as uuid } from 'uuid';
import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { Payment } from '@/domain/payment/payment.entity';
import { Commands, Events, MessageEnvelope } from '@/shared/messaging/contracts';
import { BillingWorld } from '../support/world';

function cmd(type: string, sagaId: string, payload: any): MessageEnvelope {
  return {
    messageId: uuid(),
    sagaId,
    correlationId: uuid(),
    type: type as any,
    occurredAt: new Date().toISOString(),
    source: 'os-service',
    payload,
  };
}

Given('uma ordem de serviço {string}', function (this: BillingWorld, id: string) {
  this.serviceOrderId = id;
});

Given('um pagamento aprovado de {int} centavos', async function (this: BillingWorld, amount: number) {
  const p = await this.payments.create(
    new Payment({
      serviceOrderId: this.serviceOrderId,
      quoteId: 'q-seed',
      amountCents: amount,
      mpPaymentId: `fake-mp-${uuid()}`,
      status: PaymentStatus.Approved,
    }),
  );
  this.setPaymentId(p.id!);
});

When(
  'o orquestrador envia billing.quote.requested com os items:',
  async function (this: BillingWorld, table: DataTable) {
    const items = table.hashes().map((r) => ({
      description: r.description,
      quantity: Number(r.quantity),
      unitCents: Number(r.unitCents),
    }));
    await this.handler.handle(cmd(Commands.QuoteRequested, this.serviceOrderId, {
      serviceOrderId: this.serviceOrderId,
      items,
    }));
  },
);

When('o orquestrador envia billing.quote.requested sem items', async function (this: BillingWorld) {
  await this.handler.handle(
    cmd(Commands.QuoteRequested, this.serviceOrderId, {
      serviceOrderId: this.serviceOrderId,
      items: [],
    }),
  );
});

Then(
  'o Billing publica billing.quote.generated com amountCents {int}',
  function (this: BillingWorld, amount: number) {
    const evts = this.bus.publishedOfType(Events.QuoteGenerated);
    assert.equal(evts.length, 1);
    assert.equal((evts[0].payload as any).amountCents, amount);
  },
);

Then('o Billing publica billing.quote.failed', function (this: BillingWorld) {
  assert.equal(this.bus.publishedOfType(Events.QuoteFailed).length, 1);
});

When(
  'o orquestrador envia billing.payment.requested para o quote gerado',
  async function (this: BillingWorld) {
    const generated = this.bus.publishedOfType(Events.QuoteGenerated)[0].payload as any;
    await this.handler.handle(
      cmd(Commands.PaymentRequested, this.serviceOrderId, {
        serviceOrderId: this.serviceOrderId,
        quoteId: generated.quoteId,
        amountCents: generated.amountCents,
        payer: { email: 'cliente@oficina.com', document: '12345678900' },
      }),
    );
    const [payment] = await this.payments.findByServiceOrderId(this.serviceOrderId);
    this.setPaymentId(payment.id!);
  },
);

Then('existe um pagamento com status {string}', async function (this: BillingWorld, status: string) {
  const p = await this.payments.findById(this.getPaymentId());
  assert.ok(p);
  assert.equal(p!.status, status);
});

When('o Mercado Pago aprova o pagamento e chega o webhook', async function (this: BillingWorld) {
  const p = await this.payments.findById(this.getPaymentId());
  this.mp.setStatus(p!.mpPaymentId!, 'approved');
  await this.confirmPayment.byMpPaymentId(p!.mpPaymentId!);
});

Then(
  'o Billing publica billing.payment.approved com amountCents {int}',
  function (this: BillingWorld, amount: number) {
    const evts = this.bus.publishedOfType(Events.PaymentApproved);
    assert.equal(evts.length, 1);
    assert.equal((evts[0].payload as any).amountCents, amount);
  },
);

When('o orquestrador envia billing.payment.refund.requested', async function (this: BillingWorld) {
  await this.handler.handle(
    cmd(Commands.PaymentRefundRequested, this.serviceOrderId, {
      serviceOrderId: this.serviceOrderId,
      paymentId: this.getPaymentId(),
    }),
  );
});

Then('o Billing publica billing.payment.refunded', function (this: BillingWorld) {
  assert.equal(this.bus.publishedOfType(Events.PaymentRefunded).length, 1);
});

Then('o pagamento fica com status {string}', async function (this: BillingWorld, status: string) {
  const p = await this.payments.findById(this.getPaymentId());
  assert.equal(p!.status, status);
});
