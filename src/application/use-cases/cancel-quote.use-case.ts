import { Inject, Injectable, Logger } from '@nestjs/common';
import { QuoteCancelledRequestedPayload } from '@/shared/messaging/contracts';
import { IQuoteRepository } from '../ports/quote.repository.interface';
import { QUOTE_REPOSITORY } from '../ports/tokens';

@Injectable()
export class CancelQuoteUseCase {
  private readonly logger = new Logger(CancelQuoteUseCase.name);

  constructor(@Inject(QUOTE_REPOSITORY) private readonly quotes: IQuoteRepository) {}

  async execute(payload: QuoteCancelledRequestedPayload, correlationId?: string): Promise<void> {
    const { serviceOrderId, quoteId } = payload;
    const quote = await this.quotes.findById(quoteId);
    if (!quote) {
      this.logger.warn({ serviceOrderId, quoteId, correlationId }, 'quote.cancel.notfound');
      return;
    }
    quote.cancel();
    await this.quotes.save(quote);
    this.logger.log({ serviceOrderId, quoteId, correlationId }, 'quote.cancelled');
  }
}
