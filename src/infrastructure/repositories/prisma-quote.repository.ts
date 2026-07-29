import { Injectable } from '@nestjs/common';
import { IQuoteRepository } from '@/application/ports/quote.repository.interface';
import { QuoteStatus } from '@/domain/quote/quote-status.enum';
import { Quote } from '@/domain/quote/quote.entity';
import { QuoteItem } from '@/shared/messaging/contracts';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaQuoteRepository implements IQuoteRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(row: any): Quote {
    return new Quote({
      id: row.id,
      serviceOrderId: row.serviceOrderId,
      items: row.items as QuoteItem[],
      amountCents: row.amountCents,
      status: row.status as QuoteStatus,
    });
  }

  async create(quote: Quote): Promise<Quote> {
    const row = await this.prisma.quote.create({
      data: {
        serviceOrderId: quote.serviceOrderId,
        items: quote.items as any,
        amountCents: quote.amountCents,
        status: quote.status,
      },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<Quote | null> {
    const row = await this.prisma.quote.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async findByServiceOrderId(serviceOrderId: string): Promise<Quote[]> {
    const rows = await this.prisma.quote.findMany({ where: { serviceOrderId } });
    return rows.map((r) => this.toDomain(r));
  }

  async save(quote: Quote): Promise<Quote> {
    const row = await this.prisma.quote.update({
      where: { id: quote.id },
      data: { status: quote.status, amountCents: quote.amountCents },
    });
    return this.toDomain(row);
  }
}
