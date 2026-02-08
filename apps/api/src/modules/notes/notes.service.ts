/**
 * Notes Service
 * 
 * Manages final session notes.
 * 
 * CRITICAL RULES:
 * - Notes are human-authored only
 * - AI output = drafts, never final notes
 * - Approval creates immutable audit trail
 * - Manual notes bypass AI completely
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { ApproveDraftDto } from './dto/approve-draft.dto';
import { RejectDraftDto } from './dto/reject-draft.dto';
import { CreateManualNoteDto } from './dto/create-manual-note.dto';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';

@Injectable()
export class NotesService {
  private readonly logger = new Logger(NotesService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  /**
   * Approve AI draft
   * 
   * CRITICAL FLOW: Creates approval record + final note atomically
   * 
   * Rules:
   * - Only therapist who owns session can approve
   * - Draft can only be approved once
   * - Creates immutable audit trail
   * - Final content is therapist's version (may differ from draft)
   */
  async approveDraft(
    draftId: string,
    therapistId: string,
    dto: ApproveDraftDto,
  ) {
    this.logger.log(`Approving draft ${draftId}`);

    // Get draft with session
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: draftId },
      include: {
        session: {
          include: {
            therapist: {
              include: {
                user: true,
              },
            },
          },
        },
        approval: true,
      },
    });

    if (!draft) {
      throw new NotFoundException('Draft not found');
    }

    // Verify therapist owns the session
    if (draft.session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your draft');
    }

    // Check if already approved/rejected
    if (draft.approval) {
      throw new BadRequestException(
        `Draft already ${draft.approval.status}`,
      );
    }

    // TRANSACTION: Create approval + final note atomically
    return this.prisma.$transaction(async (tx) => {
      // Create approval record
      const approval = await tx.aiApproval.create({
        data: {
          aiDraftId: draft.id,
          therapistId,
          status: 'approved',
          editedContent: dto.finalContent,
          approvedAt: new Date(),
        },
      });

      // Create final note (human-authored)
      const note = await tx.sessionNote.create({
        data: {
          sessionId: draft.sessionId,
          therapistId: therapistId,
          content: dto.finalContent,
          status: 'APPROVED',
          version: 1,
          generatedBy: 'AI',
          approvedAt: new Date(),
        },
      });

      this.logger.log(
        `Draft ${draftId} approved, final note created: ${note.id}`,
      );

      // Audit log: AI draft approved
      await tx.aiActivityLog.create({
        data: {
          userId: therapistId,
          action: AuditAction.AI_DRAFT_APPROVED,
          agent: 'human',
          region: draft.session.therapist?.user?.country || 'unknown',
          metadata: {
            draftId: draft.id,
            noteId: note.id,
            edited: draft.content !== dto.finalContent,
          },
        },
      });

      return {
        approval,
        note,
      };
    });
  }

  /**
   * Reject AI draft
   * 
   * Rules:
   * - Only therapist who owns session can reject
   * - Draft remains immutable for audit
   * - Creates rejection record with reason
   */
  async rejectDraft(
    draftId: string,
    therapistId: string,
    dto: RejectDraftDto,
  ) {
    this.logger.log(`Rejecting draft ${draftId}`);

    // Get draft with session
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: draftId },
      include: {
        session: {
          include: {
            therapist: {
              include: {
                user: true,
              },
            },
          },
        },
        approval: true,
      },
    });

    if (!draft) {
      throw new NotFoundException('Draft not found');
    }

    // Verify therapist owns the session
    if (draft.session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your draft');
    }

    // Check if already approved/rejected
    if (draft.approval) {
      throw new BadRequestException(
        `Draft already ${draft.approval.status}`,
      );
    }

    // Create rejection record
    const rejection = await this.prisma.aiApproval.create({
      data: {
        aiDraftId: draft.id,
        therapistId,
        status: 'rejected',
        editedContent: dto.reason || null,
        approvedAt: new Date(),
      },
    });

    this.logger.log(`Draft ${draftId} rejected`);

    // Audit log: AI draft rejected
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.AI_DRAFT_REJECTED,
      agent: 'human',
      region: draft.session.therapist?.user?.country || 'unknown',
      metadata: {
        draftId: draft.id,
        reason: dto.reason,
      },
    });

    return rejection;
  }

  /**
   * Create manual note (bypass AI)
   * 
   * Rules:
   * - Human-authored from start
   * - No AI involvement
   * - Direct to session_notes table
   */
  async createManualNote(
    sessionId: string,
    therapistId: string,
    dto: CreateManualNoteDto,
  ) {
    this.logger.log(`Creating manual note for session ${sessionId}`);

    // Verify session exists and belongs to therapist
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        therapist: {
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

    const note = await this.prisma.sessionNote.create({
      data: {
        sessionId,
        therapistId: therapistId,
        content: dto.content,
        status: 'APPROVED',
        version: 1,
        generatedBy: 'THERAPIST',
        approvedAt: new Date(),
      },
    });

    // Audit log: Manual note created (no AI)
    await this.audit.log({
      userId: therapistId,
      action: AuditAction.MANUAL_NOTE_CREATED,
      region: session.therapist?.user?.country || 'unknown',
      metadata: {
        sessionId,
        noteId: note.id,
      },
    });

    return note;
  }

  /**
   * Get final notes for session
   */
  async getSessionNotes(sessionId: string, therapistId: string) {
    // Verify session exists and belongs to therapist
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your session');
    }

    return this.prisma.sessionNote.findMany({
      where: { sessionId },
      include: {
        therapist: {
          include: {
            user: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get single note
   */
  async getNote(noteId: string, therapistId: string) {
    const note = await this.prisma.sessionNote.findUnique({
      where: { id: noteId },
      include: {
        therapist: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    // Verify therapist owns the note
    if (note.therapistId !== therapistId) {
      throw new ForbiddenException('Not your note');
    }

    return note;
  }

  /**
   * Get approval statistics
   */
  async getApprovalStats(therapistId: string) {
    const drafts = await this.prisma.aiDraft.findMany({
      where: {
        session: {
          therapistId,
        },
      },
      include: {
        approval: true,
      },
    });

    const total = drafts.length;
    const approved = drafts.filter(
      (d) => d.approval?.status === 'approved',
    ).length;
    const rejected = drafts.filter(
      (d) => d.approval?.status === 'rejected',
    ).length;
    const pending = drafts.filter((d) => !d.approval).length;

    // Calculate how many approved drafts were edited
    const edited = drafts.filter((d) => {
      if (!d.approval || d.approval.status !== 'approved') return false;
      return d.content !== d.approval.editedContent;
    }).length;

    return {
      total,
      approved,
      rejected,
      pending,
      edited,
      approvalRate: total > 0 ? (approved / total) * 100 : 0,
      editRate: approved > 0 ? (edited / approved) * 100 : 0,
    };
  }

  /**
   * Update note (limited to 24h window)
   */
  async updateNote(
    noteId: string,
    therapistId: string,
    content: string,
  ) {
    const note = await this.prisma.sessionNote.findUnique({
      where: { id: noteId },
      include: {
        session: true,
      },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    // Verify therapist owns the session
    if (note.session.therapistId !== therapistId) {
      throw new ForbiddenException('Not your note');
    }

    // Check 24h window
    const hoursSinceCreation =
      (Date.now() - note.createdAt.getTime()) / (1000 * 60 * 60);

    if (hoursSinceCreation > 24) {
      throw new BadRequestException(
        'Notes can only be edited within 24 hours of creation',
      );
    }

    return this.prisma.sessionNote.update({
      where: { id: noteId },
      data: {
        content,
        updatedAt: new Date(),
      },
    });
  }
}
