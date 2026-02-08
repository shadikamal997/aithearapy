import { Module } from '@nestjs/common';
import { RecordingService } from './recording.service';
import { RecordingController } from './recording.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  providers: [RecordingService, PrismaService],
  controllers: [RecordingController],
  imports: [AuditModule],
  exports: [RecordingService],
})
export class RecordingModule {}
