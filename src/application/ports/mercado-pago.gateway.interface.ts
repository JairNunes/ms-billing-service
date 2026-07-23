export interface CreatePaymentInput {
  serviceOrderId: string;
  quoteId: string;
  amountCents: number;
  payer: { email: string; document: string };
}

export interface CreatePaymentResult {
  mpPaymentId: string;
  initPoint: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface MpPaymentStatus {
  mpPaymentId: string;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
}

export interface IMercadoPagoGateway {
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  getPaymentStatus(mpPaymentId: string): Promise<MpPaymentStatus>;
  refundPayment(mpPaymentId: string): Promise<void>;
}
