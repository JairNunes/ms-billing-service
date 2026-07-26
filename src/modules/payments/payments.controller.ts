import { Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IPaymentRepository } from '@/application/ports/payment.repository.interface';
import { PAYMENT_REPOSITORY } from '@/application/ports/tokens';
import { ConfirmPaymentUseCase } from '@/application/use-cases/confirm-payment.use-case';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    private readonly confirmPayment: ConfirmPaymentUseCase,
  ) {}

  @Get(':serviceOrderId')
  @ApiOperation({ summary: 'Lista os pagamentos de uma ordem de serviço' })
  async byServiceOrder(@Param('serviceOrderId') serviceOrderId: string) {
    const list = await this.payments.findByServiceOrderId(serviceOrderId);
    return list.map((p) => ({
      id: p.id,
      serviceOrderId: p.serviceOrderId,
      quoteId: p.quoteId,
      mpPaymentId: p.mpPaymentId,
      amountCents: p.amountCents,
      status: p.status,
    }));
  }

  @Post(':id/simulate-approval')
  @ApiOperation({
    summary: 'DEV/DEMO: simula a aprovação do pagamento (dispara billing.payment.approved)',
  })
  async simulateApproval(@Param('id') id: string) {
    await this.confirmPayment.byPaymentId(id, 'approved');
    return { ok: true, paymentId: id, outcome: 'approved' };
  }

  @Post(':id/simulate-failure')
  @ApiOperation({
    summary: 'DEV/DEMO: simula a recusa do pagamento (dispara billing.payment.failed)',
  })
  async simulateFailure(@Param('id') id: string) {
    await this.confirmPayment.byPaymentId(id, 'rejected');
    return { ok: true, paymentId: id, outcome: 'rejected' };
  }
}
