/**
 * DATABASE RULES (ENFORCED BY DESIGN)
 * 
 * These rules are enforced by Prisma schema design, not just discipline.
 * If someone makes a mistake in code, the DB still protects you.
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

/**
 * HARD RULES:
 * 
 * ❌ AI cannot write SessionNote directly
 * ❌ No SessionNote without therapist authorship
 * ❌ No approval overwrite (immutable once created)
 * ✅ Drafts are immutable (create only, never update)
 * ✅ Approvals are traceable (audit trail preserved)
 * ✅ Therapist authority enforced at DB level
 */

@Injectable()
export class SessionsService {
  constructor(private prisma: PrismaService) {}

  /**
   * RULE 1: AI Creates Drafts Only (Never Final Notes)
   * 
   * AI draft is separate from session_notes table.
   * This ensures AI content is NEVER final without human approval.
   */
  async createAiDraft(
    sessionId: string,
    agentType: string,
    content: string,
  ) {
    // ✅ CORRECT: AI creates draft
    return this.prisma.aiDraft.create({
      data: {
        sessionId,
        agentType: 'session_intelligence',
        draftType: 'session_notes',
        content,
      },
    });

    // ❌ WRONG: AI writing directly to session_notes
    // This is BLOCKED by schema - no direct AI access to SessionNote
  }

  /**
   * RULE 2: Only Therapist Can Approve
   * 
   * Approval creates audit trail.
   * Once approved, draft content can be used in session_notes.
   */
  async approveDraft(
    aiDraftId: string,
    therapistId: string,
    editedContent?: string,
  ) {
    // ✅ CORRECT: Create approval record
    const approval = await this.prisma.aiApproval.create({
      data: {
        aiDraftId,
        therapistId,
        status: editedContent ? 'edited' : 'approved',
        editedContent,
        approvedAt: new Date(),
      },
    });

    // Now therapist can create final note
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: aiDraftId },
    });

    if (!draft) {
      throw new Error('Draft not found');
    }

    // ✅ CORRECT: Therapist writes final note
    return this.prisma.sessionNote.create({
      data: {
        sessionId: draft.sessionId,
        therapistId: therapistId, // Therapist is author
        content: editedContent || draft.content,
      },
    });

    // Note: Draft remains in database for audit
    // We never delete AI drafts - full traceability
  }

  /**
   * RULE 3: Drafts Are Immutable
   * 
   * Once created, AI drafts cannot be modified.
   * This preserves audit trail.
   */
  async createNewDraftVersion(
    sessionId: string,
    content: string,
  ) {
    // ✅ CORRECT: Create new draft
    return this.prisma.aiDraft.create({
      data: {
        sessionId,
        agentType: 'session_intelligence',
        draftType: 'session_notes',
        content,
      },
    });

    // ❌ WRONG: Updating existing draft
    // await this.prisma.aiDraft.update({ ... })
    // This breaks audit trail - never do this
  }

  /**
   * RULE 4: Get All Drafts for Review
   * 
   * Therapist can see all AI-generated drafts.
   * Pending approval shows what needs review.
   */
  async getPendingDrafts(therapistId: string) {
    return this.prisma.aiDraft.findMany({
      where: {
        session: {
          therapistId,
        },
        approval: null, // Not yet approved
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
   * RULE 5: No Approval Overwrite
   * 
   * Once approved, cannot change approval.
   * If therapist changes mind, create new draft + new approval.
   */
  async rejectDraft(aiDraftId: string, therapistId: string) {
    // Check if already approved
    const existing = await this.prisma.aiApproval.findUnique({
      where: { aiDraftId },
    });

    if (existing) {
      throw new Error(
        'Draft already has approval - cannot modify. Create new draft instead.',
      );
    }

    // ✅ CORRECT: Create rejection record
    return this.prisma.aiApproval.create({
      data: {
        aiDraftId,
        therapistId,
        status: 'rejected',
      },
    });
  }

  /**
   * RULE 6: Full Audit Trail
   * 
   * Every AI action is logged.
   * Region, user, timestamp tracked.
   */
  async logAiActivity(
    agentType: string,
    userId: string,
    action: string,
    country: string,
  ) {
    return this.prisma.aiActivityLog.create({
      data: {
        userId,
        agent: agentType,
        action,
        region: country.substring(0, 2),
        metadata: {
          outputSummary: 'Generated draft',
        },
      },
    });
  }
}

/**
 * EXAMPLE: Client Service (Mood Logs)
 * 
 * Shows proper Prisma usage for client features.
 */
@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Create mood log entry
   */
  async createMoodLog(
    clientId: string,
    mood: number,
    anxiety: number,
    energy: number,
    note?: string,
  ) {
    // ✅ Type-safe, enforced constraints
    return this.prisma.moodLog.create({
      data: {
        clientId,
        moodScore: mood,
        anxietyScore: anxiety,
        energyScore: energy,
        note,
        loggedAt: new Date(),
      },
    });
  }

  /**
   * Get mood history with trend analysis
   */
  async getMoodHistory(clientId: string, days: number = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.prisma.moodLog.findMany({
      where: {
        clientId,
        loggedAt: {
          gte: since,
        },
      },
      orderBy: {
        loggedAt: 'desc',
      },
    });
  }

  /**
   * Get client with therapist and AI settings
   */
  async getClientWithSettings(clientId: string) {
    return this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        user: true,
        therapist: {
          include: {
            user: true,
          },
        },
      },
    });
  }
}

/**
 * EXAMPLE: Therapist Service
 * 
 * Shows therapist-specific Prisma operations.
 */
@Injectable()
export class TherapistsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get all clients for therapist
   */
  async getClients(therapistId: string) {
    return this.prisma.client.findMany({
      where: { therapistId },
      include: {
        user: true,
      },
    });
  }

  /**
   * Update therapist AI mode
   * 
   * Controls how AI behaves for this therapist.
   */
  async updateAiMode(
    therapistId: string,
    aiMode: 'off' | 'assist' | 'suggest',
  ) {
    return this.prisma.therapist.update({
      where: { id: therapistId },
      data: {
        aiMode: aiMode as any,
      },
    });
  }

  /**
   * Get therapist with all sessions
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
}

/**
 * EXAMPLE: Approval Workflow Service
 * 
 * Shows complete approval workflow.
 */
@Injectable()
export class ApprovalsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Complete approval workflow
   */
  async approveAiDraft(
    aiDraftId: string,
    therapistId: string,
    decision: 'approved' | 'rejected' | 'edited',
    editedContent?: string,
  ) {
    // Step 1: Check if draft exists
    const draft = await this.prisma.aiDraft.findUnique({
      where: { id: aiDraftId },
      include: {
        approval: true,
        session: true,
      },
    });

    if (!draft) {
      throw new Error('Draft not found');
    }

    // Step 2: Check if already approved
    if (draft.approval) {
      throw new Error('Draft already has approval decision');
    }

    // Step 3: Verify therapist owns this session
    if (draft.session.therapistId !== therapistId) {
      throw new Error('Unauthorized - not your session');
    }

    // Step 4: Create approval record (immutable)
    const approval = await this.prisma.aiApproval.create({
      data: {
        aiDraftId,
        therapistId,
        status: decision as any,
        editedContent: decision === 'edited' ? editedContent : null,
        approvedAt: new Date(),
      },
    });

    // Step 5: If approved/edited, create final note
    if (decision === 'approved' || decision === 'edited') {
      await this.prisma.sessionNote.create({
        data: {
          sessionId: draft.sessionId,
          therapistId: therapistId,
          content: editedContent || draft.content,
        },
      });
    }

    return approval;
  }

  /**
   * Get approval statistics
   */
  async getApprovalStats(therapistId: string) {
    const [total, approved, rejected, edited] = await Promise.all([
      this.prisma.aiApproval.count({
        where: { therapistId },
      }),
      this.prisma.aiApproval.count({
        where: { therapistId, status: 'approved' },
      }),
      this.prisma.aiApproval.count({
        where: { therapistId, status: 'rejected' },
      }),
      this.prisma.aiApproval.count({
        where: { therapistId, status: 'edited' },
      }),
    ]);

    return {
      total,
      approved,
      rejected,
      edited,
      approvalRate: total > 0 ? (approved / total) * 100 : 0,
    };
  }
}

/**
 * TRANSACTIONS: When You Need Them
 * 
 * Use transactions for operations that must succeed/fail together.
 */
@Injectable()
export class TransactionExampleService {
  constructor(private prisma: PrismaService) {}

  /**
   * Example: Create session with initial setup
   */
  async createSessionWithSetup(
    therapistId: string,
    clientId: string,
    scheduledAt: Date,
  ) {
    // ✅ CORRECT: Use transaction for related operations
    return this.prisma.$transaction(async (tx) => {
      // Create session
      const session = await tx.session.create({
        data: {
          therapistId,
          clientId,
          sessionType: 'private' as any,
          scheduledAt,
          durationMinutes: 60,
          status: 'scheduled',
          languageCode: 'en',
        },
      });

      // Log activity
      await tx.aiActivityLog.create({
        data: {
          userId: therapistId,
          agent: 'admin_assistant',
          action: 'session_scheduled',
          region: 'US',
          metadata: {
            sessionId: session.id,
            inputSummary: 'Session scheduled',
            outputSummary: `Session ${session.id} created`,
          },
        },
      });

      return session;
    });
  }
}

/**
 * KEY TAKEAWAYS:
 * 
 * ✅ Use Prisma for all database access
 * ✅ Never update AI drafts - create new ones
 * ✅ Never delete approvals - they're audit records
 * ✅ Always create approval before final note
 * ✅ Use transactions for multi-step operations
 * ✅ Include relations to reduce queries
 * ✅ Use where clauses to enforce authorization
 * 
 * ❌ Never let AI write directly to session_notes
 * ❌ Never bypass approval workflow
 * ❌ Never modify historical records
 * ❌ Never expose raw Prisma to frontend
 */
