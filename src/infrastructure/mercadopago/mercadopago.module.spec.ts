import { Test } from '@nestjs/testing';
import { MERCADO_PAGO_GATEWAY } from '@/application/ports/tokens';
import { FakeMercadoPagoGateway } from './fake-mercado-pago.gateway';
import { MercadoPagoModule } from './mercadopago.module';
import { RealMercadoPagoGateway } from './real-mercado-pago.gateway';

describe('MercadoPagoModule provider factory', () => {
  const orig = process.env.MP_DRIVER;
  afterEach(() => {
    process.env.MP_DRIVER = orig;
  });

  it('provides the fake gateway when MP_DRIVER=fake', async () => {
    process.env.MP_DRIVER = 'fake';
    const moduleRef = await Test.createTestingModule({ imports: [MercadoPagoModule] }).compile();
    expect(moduleRef.get(MERCADO_PAGO_GATEWAY)).toBeInstanceOf(FakeMercadoPagoGateway);
    await moduleRef.close();
  });

  it('provides the real gateway when MP_DRIVER=real', async () => {
    process.env.MP_DRIVER = 'real';
    process.env.MP_ACCESS_TOKEN = 'tok';
    const moduleRef = await Test.createTestingModule({ imports: [MercadoPagoModule] }).compile();
    expect(moduleRef.get(MERCADO_PAGO_GATEWAY)).toBeInstanceOf(RealMercadoPagoGateway);
    await moduleRef.close();
  });
});
