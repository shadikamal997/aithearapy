import { Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { DatabaseModule } from '../../common/database.module';

/**
 * Audit Module
 * Provides read-only access to AI activity logs for transparency
 * 
 * CRITICAL: This module has NO write endpoints.
 * Logs are created automatically by other modules.
 */
@Module({
  imports: [DatabaseModule],
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
