/**
 * AI Job Processor
 * 
 * Background worker that processes AI jobs from the queue.
 * 
 * CRITICAL WORKFLOW:
 * 1. Receive job from queue
 * 2. Safety check (again, in worker context)
 * 3. Call AI via orchestrator
 * 4. Save draft to database
 * 5. Audit log
 * 6. Handle failures gracefully
 * 
 * This runs ASYNC - user never waits on AI.
 */

import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger, Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SafetyService } from '../safety/safety.service';
import { OrchestratorService } from '../agents/orchestrator.service';
import { AuditAction, DraftType } from '@therapy-platform/shared';
import {
  AI_QUEUE,
  AiJobType,
  SessionDraftJobData,
  ClientSupportJobData,
  RATE_LIMITS,
} from './ai.queue';

@Processor(AI_QUEUE)
@Injectable()
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly safety: SafetyService,
    private readonly orchestrator: OrchestratorService,
  ) {
    super();
  }

  /**
   * Process Session Draft Job
   * 
   * Called when therapist requests AI draft for session notes
   */
  async process(job: Job): Promise<any> {
    this.logger.log(`Processing job ${job.id}: ${job.name}`);

    try {
      switch (job.name) {
        case AiJobType.SESSION_DRAFT:
          return await this.handleSessionDraft(job);
        case AiJobType.CLIENT_SUPPORT:
          return await this.handleClientSupport(job);
        default:
          throw new Error(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      this.logger.error(`Job ${job.id} failed: ${error.message}`);
      throw error; // BullMQ will handle retry
    }
  }

  /**
   * Handle Session Draft Job
   */
  private async handleSessionDraft(
    job: Job<SessionDraftJobData>,
  ): Promise<void> {
    const { sessionId, userId, therapistId, action, payload, country } =
      job.data;

    this.logger.log(
      `Creating session draft for session ${sessionId}, action: ${action}`,
    );

    // 1. RATE LIMIT CHECK
    await this.checkDraftRateLimit(therapistId);

    // 2. SAFETY CHECK (in worker context)
    const inputText = this.extractTextFromPayload(payload);
    if (inputText) {
      const safetyResult = await this.safety.detectAndHandle({
        text: inputText,
        clientId: payload.clientId || '',
        sessionId,
        source: 'ai' as any,
      });

      if (safetyResult.shouldBlock) {
        this.logger.warn(
          `Session draft blocked by safety system: ${safetyResult.riskLevel}`,
        );
        throw new Error(
          'Draft creation blocked due to safety concerns. Therapist notified.',
        );
      }
    }

    // 3. CALL AI VIA ORCHESTRATOR
    const result = await this.orchestrator.runAgent({
      agent: 'session-intelligence',
      userId,
      payload: {
        action,
        ...payload,
      },
      country,
      context: {
        sessionId,
        clientId: payload.clientId,
      },
    });

    if (!result.success) {
      throw new Error(result.error || 'AI execution failed');
    }

    // 4. SAVE DRAFT TO DATABASE
    const draft = await this.prisma.aiDraft.create({
      data: {
        sessionId,
        agentType: 'session_intelligence',
        draftType: this.getDraftType(action),
        content: result.result?.content || '',
      },
    });

    this.logger.log(`Draft created: ${draft.id}`);

    // 5. AUDIT LOG
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.AI_DRAFT_CREATED,
      agent: 'ai',
      region: country,
      metadata: {
        sessionId,
        draftId: draft.id,
        action,
        jobId: job.id,
        processingTime: Date.now() - job.timestamp,
      },
    });

    // 6. OPTIONAL: Notify therapist (if desired)
    // await this.notifyTherapist(therapistId, draft.id);
  }

  /**
   * Handle Client Support Job
   */
  private async handleClientSupport(
    job: Job<ClientSupportJobData>,
  ): Promise<void> {
    const { clientId, userId, action, payload, country } = job.data;

    this.logger.log(
      `Creating client support message for client ${clientId}, action: ${action}`,
    );

    // 1. RATE LIMIT CHECK
    await this.checkSupportRateLimit(clientId);

    // 2. SAFETY CHECK
    const inputText = this.extractTextFromPayload(payload);
    if (inputText) {
      const safetyResult = await this.safety.detectAndHandle({
        text: inputText,
        clientId,
        source: 'ai' as any,
      });

      if (safetyResult.shouldBlock) {
        this.logger.warn(
          `Client support blocked by safety system: ${safetyResult.riskLevel}`,
        );
        throw new Error(
          'Support message blocked due to safety concerns. Therapist notified.',
        );
      }
    }

    // 3. CALL AI VIA ORCHESTRATOR
    const result = await this.orchestrator.runAgent({
      agent: 'client-support',
      userId,
      payload: {
        action,
        ...payload,
      },
      country,
      context: {
        clientId,
      },
    });

    if (!result.success) {
      throw new Error(result.error || 'AI execution failed');
    }

    // 4. SAVE SUPPORT MESSAGE (or draft)
    // Implementation depends on your schema
    this.logger.log(`Client support message generated successfully`);

    // 5. AUDIT LOG
    await this.audit.log({
      userId,
      action: AuditAction.AI_DRAFT_CREATED,
      agent: 'ai',
      region: country,
      metadata: {
        clientId,
        action,
        jobId: job.id,
        processingTime: Date.now() - job.timestamp,
      },
    });
  }

  /**
   * Check rate limit for drafts
   */
  private async checkDraftRateLimit(therapistId: string): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const draftCount = await this.prisma.aiDraft.count({
      where: {
        session: {
          therapistId,
        },
        createdAt: {
          gte: today,
        },
      },
    });

    if (draftCount >= RATE_LIMITS.MAX_DRAFTS_PER_THERAPIST_PER_DAY) {
      throw new Error(
        `Daily draft limit reached (${RATE_LIMITS.MAX_DRAFTS_PER_THERAPIST_PER_DAY})`,
      );
    }
  }

  /**
   * Check rate limit for client support
   */
  private async checkSupportRateLimit(clientId: string): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activityCount = await this.prisma.aiActivityLog.count({
      where: {
        userId: clientId,
        agent: 'client-support',
        createdAt: {
          gte: today,
        },
      },
    });

    if (activityCount >= RATE_LIMITS.MAX_SUPPORT_MESSAGES_PER_CLIENT_PER_DAY) {
      throw new Error(
        `Daily support message limit reached (${RATE_LIMITS.MAX_SUPPORT_MESSAGES_PER_CLIENT_PER_DAY})`,
      );
    }
  }

  /**
   * Extract text from payload for safety check
   */
  private extractTextFromPayload(payload: Record<string, any>): string {
    // Concatenate all text fields
    const fields = [
      payload.transcript,
      payload.therapistNotes,
      payload.clientHistory,
      payload.currentConcerns,
      payload.recentMood,
      payload.currentFocus,
    ].filter(Boolean);

    return fields.join('\n');
  }

  /**
   * Get draft type from action
   */
  private getDraftType(action: string): DraftType {
    switch (action) {
      case 'session-summary':
        return DraftType.SUMMARY;
      case 'treatment-suggestion':
        return DraftType.TREATMENT_PLAN;
      case 'action-items':
        return DraftType.ACTION_ITEMS;
      default:
        return DraftType.SUMMARY;
    }
  }

  /**
   * Worker lifecycle events
   */
  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Job ${job.id} completed successfully`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed after ${job.attemptsMade} attempts: ${error.message}`);
    
    // Optional: Notify therapist/admin about failure
    // this.notifyFailure(job, error);
  }

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.log(`Job ${job.id} is now active`);
  }
}
