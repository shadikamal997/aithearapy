import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  providers: [BookingsService, PrismaService],
  controllers: [BookingsController],
  imports: [AuditModule],
})
export class BookingsModule {}
