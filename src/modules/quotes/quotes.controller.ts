import { Controller, Get, Inject, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IQuoteRepository } from '@/application/ports/quote.repository.interface';
import { QUOTE_REPOSITORY } from '@/application/ports/tokens';

@ApiTags('quotes')
@Controller('quotes')
export class QuotesController {
  constructor(@Inject(QUOTE_REPOSITORY) private readonly quotes: IQuoteRepository) {}

  @Get(':serviceOrderId')
  @ApiOperation({ summary: 'Lista os orçamentos de uma ordem de serviço' })
  async byServiceOrder(@Param('serviceOrderId') serviceOrderId: string) {
    const list = await this.quotes.findByServiceOrderId(serviceOrderId);
    return list.map((q) => ({
      id: q.id,
      serviceOrderId: q.serviceOrderId,
      items: q.items,
      amountCents: q.amountCents,
      status: q.status,
    }));
  }
}
