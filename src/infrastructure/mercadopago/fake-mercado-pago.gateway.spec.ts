import { FakeMercadoPagoGateway } from './fake-mercado-pago.gateway';

describe('FakeMercadoPagoGateway', () => {
  let gw: FakeMercadoPagoGateway;

  beforeEach(() => {
    gw = new FakeMercadoPagoGateway();
  });

  it('createPayment returns pending with an init point', async () => {
    const res = await gw.createPayment({
      serviceOrderId: 'so-1',
      quoteId: 'q-1',
      amountCents: 13000,
      payer: { email: 'a@b.com', document: '1' },
    });
    expect(res.status).toBe('pending');
    expect(res.mpPaymentId).toMatch(/^fake-mp-/);
    expect(res.initPoint).toContain(res.mpPaymentId);
    const status = await gw.getPaymentStatus(res.mpPaymentId);
    expect(status.status).toBe('pending');
  });

  it('getPaymentStatus of unknown id defaults to pending', async () => {
    expect((await gw.getPaymentStatus('ghost')).status).toBe('pending');
  });

  it('setStatus/refund change the stored status', async () => {
    const res = await gw.createPayment({
      serviceOrderId: 'so-1',
      quoteId: 'q-1',
      amountCents: 100,
      payer: { email: 'a@b.com', document: '1' },
    });
    gw.setStatus(res.mpPaymentId, 'approved');
    expect((await gw.getPaymentStatus(res.mpPaymentId)).status).toBe('approved');
    await gw.refundPayment(res.mpPaymentId);
    expect((await gw.getPaymentStatus(res.mpPaymentId)).status).toBe('refunded');
  });
});
