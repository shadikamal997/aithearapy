/**
 * Approvals Service
 * 
 * Handles the critical approval workflow for AI-generated drafts.
 * 
 * CRITICAL RULES:
 * - Only therapists can approve drafts
 * - Therapist must own the session
 * - AI drafts are immutable (never modified)
 * - Approvals are append-only
 * - Safety scan before approval
 * - Creates session_notes ONLY after approval
 * - Complete audit trail
 */

import {
  Injectable,
  Logger,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { detectRisk } from '../agents/safety/safety.rules';

export interface ApproveDraftRequest {
  draftId: string;
  therapistId: string;
  finalContent: string;
  requireSafetyConfirmation?: boolean;
}

export interface RejectDraftRequest {
  draftId: string;
  therapistId: string;
  reason?: string;
}

export interface ApprovalResponse {
  success: boolean;
  approval: {
    id: string;
    draftId: string;
    therapistId: string;
    status: string;
    approvedAt: Date;
  };
  sessionNote?: {
    id: string;
    sessionId: string;
    content: string;
  };
  message: string;
}

@Injectable()
export class ApprovalsService {
  private readonly logger = new Logger(ApprovalsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Approve AI draft and create session note
   * 
   * WORKFLOW:
   * 1. Verify draft exists
   * 2. Verify therapist owns the session
   * 3. Check if already approved/rejected
   * 4. Safety scan on final content
   * 5. Create approval record
   * 6. Create session note
   * 7. Log to audit trail
   */
  async approveDraft(request: ApproveDraftRequest): Promise<ApprovalResponse> {
    this.logger.log(`Approving draft ${request.draftId}`);

    // 1. FETCH DRAFT WITH SESSION
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: request.draftId },
      include: {
        session: {
          include: {
            therapist: true,
          },
        },
        approval: true,
      },
    });

    if (!draft) {
      throw new NotFoundException('Draft not found');
    }

    // 2. VERIFY THERAPIST OWNS SESSION
    if (draft.session.therapistId !== request.therapistId) {
      throw new ForbiddenException(
        'You do not have permission to approve this draft',
      );
    }

    // 3. CHECK IF ALREADY PROCESSED
    if (draft.approval) {
      throw new BadRequestException(
        `Draft has already been ${draft.approval.status}`,
      );
    }

    // 4. SAFETY SCAN ON FINAL CONTENT
    const riskAssessment = detectRisk(request.finalContent);

    if (riskAssessment.level === 'high') {
      // HIGH RISK: Require explicit confirmation
      if (!request.requireSafetyConfirmation) {
        throw new BadRequestException(
          'High-risk content detected. Please review and explicitly confirm approval.',
        );
      }

      this.logger.warn(
        `High-risk content approved by therapist ${request.therapistId} for draft ${request.draftId}`,
      );
    }

    if (riskAssessment.level === 'medium') {
      this.logger.warn(
        `Medium-risk content approved for draft ${request.draftId}`,
      );
    }

    // 5. CREATE APPROVAL RECORD (APPEND-ONLY)
    const approval = await this.prisma.aiApproval.create({
      data: {
        aiDraftId: request.draftId,
        therapistId: request.therapistId,
        status: 'approved',
        editedContent: request.finalContent !== draft.content ? request.finalContent : null,
      },
    });

    // 6. CREATE SESSION NOTE (ONLY NOW!)
    const sessionNote = await this.prisma.sessionNote.create({
      data: {
        sessionId: draft.sessionId,
        therapistId: request.therapistId,
        content: request.finalContent,
        status: 'APPROVED',
        version: 1,
        generatedBy: 'AI',
        approvedAt: new Date(),
      },
    });

    // 7. LOG TO AUDIT TRAIL
    await this.prisma.aiActivityLog.create({
      data: {
        userId: request.therapistId,
        agent: 'therapist_approval',
        action: 'draft_approved',
        region: draft.session.therapist.licenseCountry.substring(0, 2),
        metadata: {
          draftId: draft.id,
          agentType: draft.agentType,
          sessionNoteId: sessionNote.id,
          inputSummary: `Draft approved: ${draft.id}`,
          outputSummary: `Session note created: ${sessionNote.id}`,
        },
      },
    });

    this.logger.log(
      `Draft ${request.draftId} approved, session note ${sessionNote.id} created`,
    );

    return {
      success: true,
      approval: {
        id: approval.id,
        draftId: approval.aiDraftId,
        therapistId: approval.therapistId,
        status: approval.status,
        approvedAt: approval.approvedAt,
      },
      sessionNote: {
        id: sessionNote.id,
        sessionId: sessionNote.sessionId,
        content: sessionNote.content,
      },
      message: 'Draft approved successfully and saved to session notes.',
    };
  }

  /**
   * Reject AI draft
   * 
   * WORKFLOW:
   * 1. Verify draft exists
   * 2. Verify therapist owns the session
   * 3. Check if already approved/rejected
   * 4. Create rejection record
   * 5. Log to audit trail
   * 6. No data moves to session_notes
   */
  async rejectDraft(request: RejectDraftRequest): Promise<ApprovalResponse> {
    this.logger.log(`Rejecting draft ${request.draftId}`);

    // 1. FETCH DRAFT WITH SESSION
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: request.draftId },
      include: {
        session: {
          include: {
            therapist: true,
          },
        },
        approval: true,
      },
    });

    if (!draft) {
      throw new NotFoundException('Draft not found');
    }

    // 2. VERIFY THERAPIST OWNS SESSION
    if (draft.session.therapistId !== request.therapistId) {
      throw new ForbiddenException(
        'You do not have permission to reject this draft',
      );
    }

    // 3. CHECK IF ALREADY PROCESSED
    if (draft.approval) {
      throw new BadRequestException(
        `Draft has already been ${draft.approval.status}`,
      );
    }

    // 4. CREATE REJECTION RECORD
    const approval = await this.prisma.aiApproval.create({
      data: {
        aiDraftId: request.draftId,
        therapistId: request.therapistId,
        status: 'rejected',
        editedContent: request.reason || 'No reason provided',
      },
    });

    // 5. LOG TO AUDIT TRAIL
    await this.prisma.aiActivityLog.create({
      data: {
        userId: request.therapistId,
        agent: 'therapist_approval',
        action: 'draft_rejected',
        region: draft.session.therapist.licenseCountry.substring(0, 2),
        metadata: {
          draftId: draft.id,
          agentType: draft.agentType,
          reason: request.reason || 'No reason provided',
          inputSummary: `Draft rejected: ${draft.id}`,
          outputSummary: `Reason: ${request.reason || 'No reason provided'}`,
        },
      },
    });

    this.logger.log(`Draft ${request.draftId} rejected`);

    return {
      success: true,
      approval: {
        id: approval.id,
        draftId: approval.aiDraftId,
        therapistId: approval.therapistId,
        status: approval.status,
        approvedAt: approval.approvedAt,
      },
      message: 'Draft rejected successfully. No data was saved to session notes.',
    };
  }

  /**
   * Get draft with approval status
   */
  async getDraft(draftId: string, therapistId: string) {
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: draftId },
      include: {
        session: {
          select: {
            id: true,
            therapistId: true,
          },
        },
        approval: true,
      },
    });

    if (!draft) {
      throw new NotFoundException('Draft not found');
    }

    if (draft.session.therapistId !== therapistId) {
      throw new ForbiddenException(
        'You do not have permission to view this draft',
      );
    }

    return draft;
  }

  /**
   * Map draft type to note type
   */
  private mapDraftTypeToNoteType(draftType: string): string {
    const mapping: Record<string, string> = {
      summary: 'progress',
      action_items: 'progress',
      treatment_plan: 'treatment',
      session_notes: 'progress',
      progress_report: 'progress',
    };

    return mapping[draftType] || 'progress';
  }
}
