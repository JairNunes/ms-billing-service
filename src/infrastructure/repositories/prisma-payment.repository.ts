import { Injectable } from '@nestjs/common';
import { IPaymentRepository } from '@/application/ports/payment.repository.interface';
import { PaymentStatus } from '@/domain/payment/payment-status.enum';
import { Payment } from '@/domain/payment/payment.entity';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaPaymentRepository implements IPaymentRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(row: any): Payment {
    return new Payment({
      id: row.id,
      serviceOrderId: row.serviceOrderId,
      quoteId: row.quoteId,
      amountCents: row.amountCents,
      mpPaymentId: row.mpPaymentId,
      status: row.status as PaymentStatus,
    });
  }

  async create(payment: Payment): Promise<Payment> {
    const row = await this.prisma.payment.create({
      data: {
        serviceOrderId: payment.serviceOrderId,
        quoteId: payment.quoteId,
        amountCents: payment.amountCents,
        mpPaymentId: payment.mpPaymentId ?? null,
        status: payment.status,
      },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<Payment | null> {
    const row = await this.prisma.payment.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async findByMpPaymentId(mpPaymentId: string): Promise<Payment | null> {
    const row = await this.prisma.payment.findFirst({ where: { mpPaymentId } });
    return row ? this.toDomain(row) : null;
  }

  async findByServiceOrderId(serviceOrderId: string): Promise<Payment[]> {
    const rows = await this.prisma.payment.findMany({ where: { serviceOrderId } });
    return rows.map((r) => this.toDomain(r));
  }

  async save(payment: Payment): Promise<Payment> {
    const row = await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: payment.status, mpPaymentId: payment.mpPaymentId ?? null },
    });
    return this.toDomain(row);
  }
}
