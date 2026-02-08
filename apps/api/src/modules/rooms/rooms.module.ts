import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomsController } from './rooms.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { RtcModule } from '../rtc/rtc.module';
import { PaymentModule } from '../payments/payment.module';
import { SubscriptionModule } from '../subscriptions/subscription.module';

@Module({
  providers: [RoomsService, PrismaService],
  controllers: [RoomsController],
  imports: [AuditModule, RtcModule, PaymentModule, SubscriptionModule],
  exports: [RoomsService],
})
export class RoomsModule {}
