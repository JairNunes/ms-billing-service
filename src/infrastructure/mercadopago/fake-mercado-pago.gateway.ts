import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import {
  CreatePaymentInput,
  CreatePaymentResult,
  IMercadoPagoGateway,
  MpPaymentStatus,
} from '@/application/ports/mercado-pago.gateway.interface';

@Injectable()
export class FakeMercadoPagoGateway implements IMercadoPagoGateway {
  private readonly logger = new Logger(FakeMercadoPagoGateway.name);
  private readonly store = new Map<string, MpPaymentStatus['status']>();

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const mpPaymentId = `fake-mp-${uuid()}`;
    this.store.set(mpPaymentId, 'pending');
    this.logger.log(
      { serviceOrderId: input.serviceOrderId, mpPaymentId, amountCents: input.amountCents },
      'fake.mp.createPayment',
    );
    return {
      mpPaymentId,
      initPoint: `https://fake.mercadopago.local/checkout/${mpPaymentId}`,
      status: 'pending',
    };
  }

  async getPaymentStatus(mpPaymentId: string): Promise<MpPaymentStatus> {
    const status = this.store.get(mpPaymentId) ?? 'pending';
    return { mpPaymentId, status };
  }

  async refundPayment(mpPaymentId: string): Promise<void> {
    this.store.set(mpPaymentId, 'refunded');
    this.logger.log({ mpPaymentId }, 'fake.mp.refund');
  }

  setStatus(mpPaymentId: string, status: MpPaymentStatus['status']): void {
    this.store.set(mpPaymentId, status);
  }
}
