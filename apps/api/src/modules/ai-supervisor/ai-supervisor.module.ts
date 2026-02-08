/**
 * STEP 15: AI Supervisor Module
 * 
 * Provides AI capabilities with strict controls
 */

import { Module } from '@nestjs/common';
import { AISupervisorService } from './ai-supervisor.service';
import { AISupervisorController } from './ai-supervisor.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [AISupervisorController],
  providers: [AISupervisorService],
  exports: [AISupervisorService],
})
export class AISupervisorModule {}
