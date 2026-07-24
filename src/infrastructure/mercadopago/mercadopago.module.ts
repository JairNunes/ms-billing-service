import { Global, Module } from '@nestjs/common';
import { MERCADO_PAGO_GATEWAY } from '@/application/ports/tokens';
import { loadAppConfig } from '../config/app-config';
import { FakeMercadoPagoGateway } from './fake-mercado-pago.gateway';
import { RealMercadoPagoGateway } from './real-mercado-pago.gateway';

const mpProvider = {
  provide: MERCADO_PAGO_GATEWAY,
  useFactory: () => {
    const cfg = loadAppConfig();
    if (cfg.mpDriver === 'real') {
      return new RealMercadoPagoGateway({
        accessToken: cfg.mp.accessToken,
        notificationUrl: cfg.mp.notificationUrl,
      });
    }
    return new FakeMercadoPagoGateway();
  },
};

@Global()
@Module({
  providers: [mpProvider],
  exports: [MERCADO_PAGO_GATEWAY],
})
export class MercadoPagoModule {}
