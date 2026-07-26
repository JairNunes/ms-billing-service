import { Body, Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfirmPaymentUseCase } from '@/application/use-cases/confirm-payment.use-case';
import { MercadoPagoWebhookDto } from './mercadopago-webhook.dto';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly confirmPayment: ConfirmPaymentUseCase) {}

  @Post('mercadopago')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Recebe a notificação do Mercado Pago, consulta o status e reage (approve/fail)',
  })
  async mercadopago(@Body() body: MercadoPagoWebhookDto) {
    const mpPaymentId = body?.data?.id || body['data.id'];
    if (!mpPaymentId) {
      this.logger.warn({ body }, 'webhook.mp.missing-id');
      return { ok: false, reason: 'missing payment id' };
    }
    this.logger.log({ mpPaymentId }, 'webhook.mp.received');
    await this.confirmPayment.byMpPaymentId(mpPaymentId);
    return { ok: true, mpPaymentId };
  }
}
