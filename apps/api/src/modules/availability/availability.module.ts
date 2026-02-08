import { Module } from '@nestjs/common';
import { AvailabilityService } from './availability.service';
import { AvailabilityController } from './availability.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  providers: [AvailabilityService, PrismaService],
  controllers: [AvailabilityController],
  imports: [AuditModule],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
