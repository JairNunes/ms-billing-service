import { Payment } from '@/domain/payment/payment.entity';

export interface IPaymentRepository {
  create(payment: Payment): Promise<Payment>;
  findById(id: string): Promise<Payment | null>;
  findByMpPaymentId(mpPaymentId: string): Promise<Payment | null>;
  findByServiceOrderId(serviceOrderId: string): Promise<Payment[]>;
  save(payment: Payment): Promise<Payment>;
}
