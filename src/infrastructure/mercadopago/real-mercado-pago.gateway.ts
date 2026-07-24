import { Injectable, Logger } from '@nestjs/common';
import { MercadoPagoConfig, Preference, Payment as MpPayment, PaymentRefund } from 'mercadopago';
import {
  CreatePaymentInput,
  CreatePaymentResult,
  IMercadoPagoGateway,
  MpPaymentStatus,
} from '@/application/ports/mercado-pago.gateway.interface';

export interface RealMpConfig {
  accessToken: string;
  notificationUrl?: string;
}

@Injectable()
export class RealMercadoPagoGateway implements IMercadoPagoGateway {
  private readonly logger = new Logger(RealMercadoPagoGateway.name);
  private readonly client: MercadoPagoConfig;

  constructor(private readonly config: RealMpConfig) {
    this.client = new MercadoPagoConfig({ accessToken: config.accessToken });
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const preference = new Preference(this.client);
    const res = await preference.create({
      body: {
        items: [
          {
            id: input.quoteId,
            title: `Ordem de Serviço ${input.serviceOrderId}`,
            quantity: 1,
            unit_price: input.amountCents / 100,
            currency_id: 'BRL',
          },
        ],
        payer: { email: input.payer.email },
        external_reference: input.serviceOrderId,
        ...(this.config.notificationUrl ? { notification_url: this.config.notificationUrl } : {}),
      },
    });

    const mpPaymentId = String(res.id);
    this.logger.log(
      { serviceOrderId: input.serviceOrderId, mpPaymentId },
      'real.mp.preference.created',
    );
    return {
      mpPaymentId,
      initPoint: res.init_point ?? res.sandbox_init_point ?? '',
      status: 'pending',
    };
  }

  async getPaymentStatus(mpPaymentId: string): Promise<MpPaymentStatus> {
    const payment = new MpPayment(this.client);
    const res = await payment.get({ id: mpPaymentId });
    return { mpPaymentId, status: this.mapStatus(res.status) };
  }

  async refundPayment(mpPaymentId: string): Promise<void> {
    const refund = new PaymentRefund(this.client);
    await refund.create({ payment_id: mpPaymentId });
    this.logger.log({ mpPaymentId }, 'real.mp.refund');
  }

  private mapStatus(status?: string): MpPaymentStatus['status'] {
    switch (status) {
      case 'approved':
        return 'approved';
      case 'refunded':
      case 'charged_back':
        return 'refunded';
      case 'rejected':
      case 'cancelled':
        return 'rejected';
      default:
        return 'pending';
    }
  }
}
