/**
 * Queues Module
 * 
 * Manages background job processing with BullMQ + Redis.
 * 
 * RESPONSIBILITIES:
 * - Configure Redis connection
 * - Register AI queue
 * - Provide processors
 * - Export queue for other modules
 * 
 * WHY QUEUES:
 * - Async AI processing (no blocking HTTP requests)
 * - Retry logic (AI calls can fail)
 * - Rate limiting (cost control)
 * - Scalability (horizontal scaling)
 */

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AiProcessor } from './ai.processor';
import { QueueService } from './queue.service';
import { AI_QUEUE } from './ai.queue';
import { PrismaModule } from '../../common/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { SafetyModule } from '../safety/safety.module';
import { AgentsModule } from '../agents/agents.module';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: configService.get<number>('REDIS_PORT', 6379),
          password: configService.get<string>('REDIS_PASSWORD'),
          db: configService.get<number>('REDIS_DB', 0),
        },
        defaultJobOptions: {
          removeOnComplete: {
            age: 7 * 24 * 60 * 60, // 7 days
            count: 1000,
          },
          removeOnFail: {
            age: 30 * 24 * 60 * 60, // 30 days
            count: 5000,
          },
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({
      name: AI_QUEUE,
    }),
    PrismaModule,
    AuditModule,
    SafetyModule,
    AgentsModule,
  ],
  providers: [AiProcessor, QueueService],
  exports: [BullModule, QueueService],
})
export class QueuesModule {}
