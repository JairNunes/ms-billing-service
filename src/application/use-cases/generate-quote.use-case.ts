import { Inject, Injectable, Logger } from '@nestjs/common';
import { Quote } from '@/domain/quote/quote.entity';
import { ValidationError } from '@/shared/errors/domain.error';
import { Events, QuoteRequestedPayload } from '@/shared/messaging/contracts';
import { buildEnvelope } from '@/shared/messaging/envelope.factory';
import { MessagePublisher } from '@/shared/messaging/message-publisher.port';
import { MESSAGE_PUBLISHER } from '@/shared/messaging/messaging.tokens';
import { IQuoteRepository } from '../ports/quote.repository.interface';
import { QUOTE_REPOSITORY } from '../ports/tokens';

@Injectable()
export class GenerateQuoteUseCase {
  private readonly logger = new Logger(GenerateQuoteUseCase.name);

  constructor(
    @Inject(QUOTE_REPOSITORY) private readonly quotes: IQuoteRepository,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: MessagePublisher,
  ) {}

  async execute(payload: QuoteRequestedPayload, correlationId?: string): Promise<void> {
    const { serviceOrderId, items } = payload;
    try {
      const quote = new Quote({ serviceOrderId, items });
      const saved = await this.quotes.create(quote);
      this.logger.log(
        { serviceOrderId, quoteId: saved.id, amountCents: saved.amountCents, correlationId },
        'quote.generated',
      );
      await this.publisher.publish(
        buildEnvelope(
          Events.QuoteGenerated,
          serviceOrderId,
          { serviceOrderId, quoteId: saved.id!, amountCents: saved.amountCents },
          correlationId,
        ),
      );
    } catch (err) {
      const reason = err instanceof ValidationError ? err.message : 'Failed to generate quote';
      this.logger.warn({ serviceOrderId, reason, correlationId }, 'quote.failed');
      await this.publisher.publish(
        buildEnvelope(
          Events.QuoteFailed,
          serviceOrderId,
          { serviceOrderId, reason },
          correlationId,
        ),
      );
    }
  }
}
