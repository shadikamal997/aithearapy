/**
 * STEP 14: Subscription Module
 * 
 * Provides patient-only room access management
 */

import { Module } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { SubscriptionController } from './subscription.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [SubscriptionController],
  providers: [SubscriptionService],
  exports: [SubscriptionService], // For RoomsService integration
})
export class SubscriptionModule {}
