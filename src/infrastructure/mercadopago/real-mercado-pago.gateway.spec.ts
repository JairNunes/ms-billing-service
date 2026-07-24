const preferenceCreate = jest.fn();
const paymentGet = jest.fn();
const refundCreate = jest.fn();

jest.mock('mercadopago', () => ({
  MercadoPagoConfig: jest.fn().mockImplementation(() => ({})),
  Preference: jest.fn().mockImplementation(() => ({ create: preferenceCreate })),
  Payment: jest.fn().mockImplementation(() => ({ get: paymentGet })),
  PaymentRefund: jest.fn().mockImplementation(() => ({ create: refundCreate })),
}));

import { RealMercadoPagoGateway } from './real-mercado-pago.gateway';

describe('RealMercadoPagoGateway', () => {
  let gw: RealMercadoPagoGateway;

  beforeEach(() => {
    jest.clearAllMocks();
    gw = new RealMercadoPagoGateway({ accessToken: 'tok', notificationUrl: 'http://hook' });
  });

  it('createPayment builds a preference and returns id + init_point', async () => {
    preferenceCreate.mockResolvedValue({ id: 12345, init_point: 'https://mp/checkout' });
    const res = await gw.createPayment({
      serviceOrderId: 'so-1',
      quoteId: 'q-1',
      amountCents: 13000,
      payer: { email: 'a@b.com', document: '1' },
    });
    expect(res.mpPaymentId).toBe('12345');
    expect(res.initPoint).toBe('https://mp/checkout');
    expect(res.status).toBe('pending');
    const body = preferenceCreate.mock.calls[0][0].body;
    expect(body.items[0].unit_price).toBe(130);
    expect(body.notification_url).toBe('http://hook');
    expect(body.external_reference).toBe('so-1');
  });

  it('createPayment falls back to sandbox_init_point and empty string', async () => {
    preferenceCreate.mockResolvedValue({ id: 1, sandbox_init_point: 'https://sandbox' });
    const res = await gw.createPayment({
      serviceOrderId: 'so-1',
      quoteId: 'q-1',
      amountCents: 100,
      payer: { email: 'a@b.com', document: '1' },
    });
    expect(res.initPoint).toBe('https://sandbox');
  });

  it('omits notification_url when not configured', async () => {
    const gw2 = new RealMercadoPagoGateway({ accessToken: 'tok' });
    preferenceCreate.mockResolvedValue({ id: 1, init_point: 'x' });
    await gw2.createPayment({
      serviceOrderId: 'so-1',
      quoteId: 'q-1',
      amountCents: 100,
      payer: { email: 'a@b.com', document: '1' },
    });
    expect(preferenceCreate.mock.calls[0][0].body.notification_url).toBeUndefined();
  });

  it('getPaymentStatus maps MP statuses', async () => {
    paymentGet.mockResolvedValueOnce({ status: 'approved' });
    expect((await gw.getPaymentStatus('1')).status).toBe('approved');
    paymentGet.mockResolvedValueOnce({ status: 'rejected' });
    expect((await gw.getPaymentStatus('1')).status).toBe('rejected');
    paymentGet.mockResolvedValueOnce({ status: 'cancelled' });
    expect((await gw.getPaymentStatus('1')).status).toBe('rejected');
    paymentGet.mockResolvedValueOnce({ status: 'refunded' });
    expect((await gw.getPaymentStatus('1')).status).toBe('refunded');
    paymentGet.mockResolvedValueOnce({ status: 'charged_back' });
    expect((await gw.getPaymentStatus('1')).status).toBe('refunded');
    paymentGet.mockResolvedValueOnce({ status: 'in_process' });
    expect((await gw.getPaymentStatus('1')).status).toBe('pending');
    paymentGet.mockResolvedValueOnce({});
    expect((await gw.getPaymentStatus('1')).status).toBe('pending');
  });

  it('refundPayment creates a refund for the payment id', async () => {
    refundCreate.mockResolvedValue({});
    await gw.refundPayment('999');
    expect(refundCreate).toHaveBeenCalledWith({ payment_id: '999' });
  });
});
