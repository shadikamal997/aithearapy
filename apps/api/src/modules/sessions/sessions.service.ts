/**
 * Sessions Service
 * 
 * Manages therapy session lifecycle.
 * 
 * RULES:
 * - Sessions belong to therapist
 * - Only therapist can modify their sessions
 * - AI drafts are separate from final notes
 * - Status transitions are validated
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { OrchestratorService } from '../agents/orchestrator.service';
import { QueueService } from '../queues/queue.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { GenerateDraftDto } from './dto/generate-draft.dto';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { LanguageService } from '../languages/language.service';

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(
    private prisma: PrismaService,
    private orchestrator: OrchestratorService,
    private queueService: QueueService,
    private audit: AuditService,
    private languageService: LanguageService,
  ) {}

  /**
   * Create new session
   * 
   * Only therapist can create sessions
   * STEP 5: Language must match - booking blocked if therapist doesn't speak selected language
   */
  async createSession(therapistId: string, dto: CreateSessionDto) {
    this.logger.log(`Creating session for therapist ${therapistId}`);

    // STEP 5: Validate language is active
    await this.languageService.validateLanguageCode(dto.languageCode);

    // STEP 5: Verify therapist speaks the selected language
    const therapistSpeaksLanguage = await this.languageService.therapistSpeaksLanguage(
      therapistId,
      dto.languageCode,
    );

    if (!therapistSpeaksLanguage) {
      throw new BadRequestException(
        `Cannot book session: therapist does not speak ${dto.languageCode}. Please select a language the therapist speaks.`,
      );
    }

    // Verify client exists and belongs to therapist
    const client = await this.prisma.client.findUnique({
      where: { id: dto.clientId },
      include: {
        user: true,
      },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    if (client.therapistId !== therapistId) {
      throw new ForbiddenException('Client does not belong to you');
    }

    const session = await this.prisma.session.create({
      data: {
        therapistId,
        clientId: dto.clientId,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : new Date(),
        durationMinutes: dto.durationMinutes || 60,
        sessionType: (dto.sessionType || 'private') as any,
        status: 'scheduled',
        languageCode: dto.languageCode, // STEP 5: Explicit language declaration
      },
      include: {
        client: {
          include: {
            user: true,
          },
        },
      },
    });

    // Audit log: Session created
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.SESSION_CREATED,
      region: client.user.country || 'unknown',
    });

    return session;
  }

  /**
   * Get sessions for therapist
   */
  async getTherapistSessions(therapistId: string, limit: number = 50) {
    return this.prisma.session.findMany({
      where: { therapistId },
      include: {
        client: {
          include: {
            user: true,
          },
        },
        sessionNotes: true,
        aiDrafts: {
          include: {
            approval: true,
          },
        },
      },
      orderBy: {
        scheduledAt: 'desc',
      },
      take: limit,
    });
  }

  /**
   * Get single session
   */
  async getSession(sessionId: string, therapistId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: {
          include: {
            user: true,
          },
        },
        sessionNotes: {
          orderBy: {
            createdAt: 'desc',
          },
        },
        aiDrafts: {
          include: {
            approval: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    return session;
  }

  /**
   * Update session
   */
  async updateSession(
    sessionId: string,
    therapistId: string,
    dto: UpdateSessionDto,
  ) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    return this.prisma.session.update({
      where: { id: sessionId },
      data: {
        scheduledAt: dto.scheduledAt
          ? new Date(dto.scheduledAt)
          : undefined,
        durationMinutes: dto.durationMinutes,
        status: dto.status as any,
      },
    });
  }

  /**
   * Complete session
   */
  async completeSession(sessionId: string, therapistId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    if (session.status === 'completed') {
      throw new BadRequestException('Session already completed');
    }

    const updated = await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'completed',
      },
    });

    // Audit log: Session completed
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.SESSION_COMPLETED,
      region: session.client?.user?.country || 'unknown',
    });

    return updated;
  }

  /**
   * Generate AI draft for session (ASYNC - Production version)
   * 
   * CRITICAL: This enqueues the work instead of blocking HTTP request
   * 
   * Flow:
   * 1. Validate session and permissions
   * 2. Enqueue job to Redis
   * 3. Return immediately with job ID
   * 4. Worker processes job in background
   * 5. Draft appears in database when ready
   * 
   * Frontend should:
   * - Show "Draft is being prepared..."
   * - Poll /drafts endpoint or use WebSocket
   * - Display draft when ready
   */
  async generateAiDraftAsync(
    sessionId: string,
    therapistId: string,
    country: string,
    dto: GenerateDraftDto,
  ): Promise<{
    status: 'pending';
    jobId: string;
    message: string;
  }> {
    this.logger.log(`Enqueuing AI draft job for session ${sessionId}`);

    // Get session with client
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: {
          include: {
            therapist: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    // Verify therapist owns this session
    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    // Check if AI is enabled for this therapist
    if (session.client.therapist.aiMode === 'off') {
      throw new BadRequestException(
        'AI features are disabled for your account',
      );
    }

    // Enqueue job (no waiting!)
    const jobId = await this.queueService.enqueueSessionDraft({
      sessionId,
      userId: therapistId,
      therapistId,
      action: 'session-summary',
      payload: {
        transcript: dto.transcript,
        therapistNotes: dto.notes,
        sessionDuration: session.durationMinutes,
        sessionType: session.sessionType,
        clientId: session.clientId,
      },
      country,
    });

    this.logger.log(`Draft job enqueued with ID: ${jobId}`);

    return {
      status: 'pending',
      jobId,
      message: 'AI draft is being prepared. It will appear in your drafts shortly.',
    };
  }

  /**
   * Generate AI draft for session (SYNC - Legacy/Development)
   * 
   * DEPRECATED: Use generateAiDraftAsync in production
   * 
   * This method blocks the HTTP request until AI completes.
   * Only use for:
   * - Development/testing
   * - When Redis is unavailable
   * - Backward compatibility
   */
  async generateAiDraft(
    sessionId: string,
    therapistId: string,
    country: string,
    dto: GenerateDraftDto,
  ) {
    this.logger.log(`Generating AI draft for session ${sessionId}`);

    // Get session with client
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: {
          include: {
            therapist: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    // Verify therapist owns this session
    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    // Check if AI is enabled for this therapist
    if (session.client.therapist.aiMode === 'off') {
      throw new BadRequestException(
        'AI features are disabled for your account',
      );
    }

    // Run AI agent through orchestrator
    const result = await this.orchestrator.runAgent({
      agent: 'session-intelligence',
      userId: therapistId,
      country,
      payload: {
        action: 'session-summary',
        transcript: dto.transcript,
        therapistNotes: dto.notes,
        sessionDuration: session.durationMinutes,
        sessionType: session.sessionType,
      },
      context: {
        sessionId: session.id,
        clientId: session.clientId,
      },
    });

    if (!result.success) {
      throw new BadRequestException(
        result.error || 'AI draft generation failed',
      );
    }

    if (!result.result?.content) {
      throw new BadRequestException('AI did not return content');
    }

    // Create draft (NOT final note)
    const draft = await this.prisma.aiDraft.create({
      data: {
        sessionId,
        agentType: 'session_intelligence' as any,
        draftType: 'session_notes' as any,
        content: result.result.content,
      },
    });

    this.logger.log(`AI draft created: ${draft.id}`);

    // Audit log: AI draft created
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.AI_DRAFT_CREATED,
      agent: 'session-intelligence',
      region: country,
      metadata: {
        sessionId: session.id,
        draftId: draft.id,
      },
    });

    return {
      draft,
      activityLogId: result.activityLogId,
    };
  }

  /**
   * Get job status (for polling)
   */
  async getDraftJobStatus(jobId: string) {
    return this.queueService.getJobStatus(jobId);
  }

  /**
   * Generate AI draft for session
   * 
   * CRITICAL: This creates a DRAFT, not a final note
   * 
   * Rules:
   * - Only therapist can trigger
   * - Client must have AI enabled
   * - Creates draft in ai_drafts table
   * - Requires approval to become final note
   */
  async generateAiDraft_OLD(
    sessionId: string,
    therapistId: string,
    country: string,
    dto: GenerateDraftDto,
  ) {
    this.logger.log(`Generating AI draft for session ${sessionId}`);

    // Get session with client
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: {
          include: {
            therapist: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    // Verify therapist owns this session
    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    // Check if AI is enabled for this therapist
    if (session.client.therapist.aiMode === 'off') {
      throw new BadRequestException(
        'AI features are disabled for your account',
      );
    }

    // Run AI agent through orchestrator
    const result = await this.orchestrator.runAgent({
      agent: 'session-intelligence',
      userId: therapistId,
      country,
      payload: {
        action: 'session-summary',
        transcript: dto.transcript,
        therapistNotes: dto.notes,
        sessionDuration: session.durationMinutes,
        sessionType: session.sessionType,
      },
      context: {
        sessionId: session.id,
        clientId: session.clientId,
      },
    });

    if (!result.success) {
      throw new BadRequestException(
        result.error || 'AI draft generation failed',
      );
    }

    if (!result.result?.content) {
      throw new BadRequestException('AI did not return content');
    }

    // Create draft (NOT final note)
    const draft = await this.prisma.aiDraft.create({
      data: {
        sessionId,
        agentType: 'session_intelligence' as any,
        draftType: 'session_notes' as any,
        content: result.result.content,
      },
    });

    this.logger.log(`AI draft created: ${draft.id}`);

    // Audit log: AI draft created
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.AI_DRAFT_CREATED,
      agent: 'session-intelligence',
      region: country,
      metadata: {
        sessionId: session.id,
        draftId: draft.id,
      },
    });

    return {
      draft,
      activityLogId: result.activityLogId,
    };
  }

  /**
   * Get pending drafts for therapist
   */
  async getPendingDrafts(therapistId: string) {
    return this.prisma.aiDraft.findMany({
      where: {
        session: {
          therapistId,
        },
        approval: null, // Not yet approved or rejected
      },
      include: {
        session: {
          include: {
            client: {
              include: {
                user: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get all drafts for session
   */
  async getSessionDrafts(sessionId: string, therapistId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    return this.prisma.aiDraft.findMany({
      where: { sessionId },
      include: {
        approval: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Delete session (admin only, rarely used)
   */
  async deleteSession(sessionId: string, therapistId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    // Check if has final notes
    const notesCount = await this.prisma.sessionNote.count({
      where: { sessionId },
    });

    if (notesCount > 0) {
      throw new BadRequestException(
        'Cannot delete session with final notes. Contact admin.',
      );
    }

    return this.prisma.session.delete({
      where: { id: sessionId },
    });
  }
}
