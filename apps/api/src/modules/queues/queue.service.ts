/**
 * Queue Service
 * 
 * Service layer for adding jobs to queues.
 * 
 * Used by controllers to enqueue AI work instead of
 * calling AI synchronously.
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  AI_QUEUE,
  AiJobType,
  SessionDraftJobData,
  ClientSupportJobData,
  DEFAULT_JOB_OPTIONS,
} from './ai.queue';

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(
    @InjectQueue(AI_QUEUE)
    private readonly aiQueue: Queue,
  ) {}

  /**
   * Enqueue session draft job
   * 
   * Instead of:
   *   const result = await orchestrator.runAgent(...)
   * 
   * Do:
   *   await queueService.enqueueSessionDraft(...)
   *   return { status: 'pending' }
   */
  async enqueueSessionDraft(data: SessionDraftJobData): Promise<string> {
    const job = await this.aiQueue.add(
      AiJobType.SESSION_DRAFT,
      data,
      DEFAULT_JOB_OPTIONS,
    );

    this.logger.log(
      `Enqueued session draft job ${job.id} for session ${data.sessionId}`,
    );

    return job.id!;
  }

  /**
   * Enqueue client support job
   */
  async enqueueClientSupport(data: ClientSupportJobData): Promise<string> {
    const job = await this.aiQueue.add(
      AiJobType.CLIENT_SUPPORT,
      data,
      DEFAULT_JOB_OPTIONS,
    );

    this.logger.log(
      `Enqueued client support job ${job.id} for client ${data.clientId}`,
    );

    return job.id!;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<{
    status: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';
    progress?: number;
    result?: any;
    failedReason?: string;
  }> {
    const job = await this.aiQueue.getJob(jobId);

    if (!job) {
      return { status: 'failed', failedReason: 'Job not found' };
    }

    const state = await job.getState();
    const progress = job.progress;
    const result = job.returnvalue;
    const failedReason = job.failedReason;

    return {
      status: state as any,
      progress: typeof progress === 'number' ? progress : undefined,
      result,
      failedReason,
    };
  }

  /**
   * Get queue stats
   */
  async getQueueStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    const counts = await this.aiQueue.getJobCounts(
      'waiting',
      'active',
      'completed',
      'failed',
      'delayed',
    );

    return {
      waiting: counts.waiting || 0,
      active: counts.active || 0,
      completed: counts.completed || 0,
      failed: counts.failed || 0,
      delayed: counts.delayed || 0,
    };
  }

  /**
   * Clean old jobs (maintenance)
   */
  async cleanOldJobs(): Promise<void> {
    await this.aiQueue.clean(7 * 24 * 60 * 60 * 1000, 1000, 'completed');
    await this.aiQueue.clean(30 * 24 * 60 * 60 * 1000, 5000, 'failed');
    this.logger.log('Cleaned old jobs from queue');
  }
}
