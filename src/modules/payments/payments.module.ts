import { Module } from '@nestjs/common';
import { ApplicationModule } from '@/application/application.module';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [ApplicationModule],
  controllers: [PaymentsController],
})
export class PaymentsModule {}
