/**
 * STEP 16: Session Notes Service (AI-Assisted, Therapist-Controlled)
 * 
 * CORE RESPONSIBILITY:
 * - Generate AI drafts on therapist request
 * - Therapist reviews, edits, and explicitly approves
 * - Track full version history
 * - AI cannot auto-save or modify approved notes
 * 
 * CRITICAL RULES:
 * - AI output is always DRAFT
 * - Therapist must approve before finalizing
 * - Every edit creates a version entry
 * - AI cannot access approved notes without explicit permission
 * - All actions are logged
 */

import {
  Injectable,
  Logger,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AISupervisorService } from '../ai-supervisor/ai-supervisor.service';
import { AuditService } from '../audit/audit.service';
import { NoteStatus, SessionStatus } from '@prisma/client';
import { AuditAction } from '@therapy-platform/shared';
import { AgentType } from '../ai-supervisor/ai.types';

export interface GenerateDraftRequest {
  sessionId: string;
  therapistId: string;
  therapistInput?: string; // Optional context from therapist
}

export interface ApproveDraftRequest {
  noteId: string;
  therapistId: string;
  editedContent?: string; // If therapist edited before approval
}

export interface EditNoteRequest {
  noteId: string;
  therapistId: string;
  content: string;
}

@Injectable()
export class SessionNotesService {
  private readonly logger = new Logger(SessionNotesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiSupervisor: AISupervisorService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * STEP 16.1: Generate AI Draft
   * 
   * Rules:
   * - Therapist must own session
   * - Session must be completed
   * - AI cannot access recordings
   * - AI uses TEXT data only (session metadata, therapist input, prior notes)
   * - Output is always DRAFT
   */
  async generateDraft(request: GenerateDraftRequest) {
    const { sessionId, therapistId, therapistInput } = request;

    // Validate session ownership
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        client: true,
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
      this.logger.warn(
        `Therapist ${therapistId} attempted to generate notes for session ${sessionId} (not owner)`,
      );
      throw new ForbiddenException('You do not own this session');
    }

    // Session must be completed
    if (session.status !== SessionStatus.completed) {
      throw new BadRequestException('Session must be completed before generating notes');
    }

    // Get prior notes (TEXT ONLY - no recordings)
    const priorNotes = await this.prisma.sessionNote.findMany({
      where: {
        session: {
          clientId: session.clientId,
          therapistId: therapistId,
          status: SessionStatus.completed,
        },
        status: NoteStatus.APPROVED,
      },
      orderBy: { createdAt: 'desc' },
      take: 3, // Last 3 sessions
      select: {
        content: true,
        createdAt: true,
      },
    });

    // Call AI Supervisor (Clinical Notes Agent)
    const aiResponse = await this.aiSupervisor.executeRequest({
      agentType: AgentType.CLINICAL_NOTES,
      userId: session.therapist.userId, // Use user ID, not therapist ID
      context: {
        sessionId,
        therapistId, // This is the therapist record ID (required by ClinicalNotesAgent)
        therapistInput: {
          mainTopics: [therapistInput || ''],
          observations: therapistInput || '',
        },
        priorNotes: priorNotes.map((n) => ({
          date: n.createdAt.toISOString().split('T')[0],
          summary: n.content.substring(0, 500), // First 500 chars for context
        })),
        sessionMetadata: {
          date: session.scheduledAt.toISOString().split('T')[0],
          duration: session.durationMinutes,
          clientId: session.clientId,
        },
      },
    });

    if (!aiResponse.success) {
      throw new BadRequestException(`AI draft generation failed: ${aiResponse.error}`);
    }

    // Create draft note (DRAFT status)
    const draftNote = await this.prisma.sessionNote.create({
      data: {
        sessionId,
        therapistId,
        content: aiResponse.data.draftNote.content, // Use draftNote.content
        status: NoteStatus.DRAFT,
        version: 1,
        generatedBy: 'AI',
      },
    });

    // Create initial version entry
    await this.prisma.noteVersion.create({
      data: {
        noteId: draftNote.id,
        content: aiResponse.data.draftNote.content,
        editedBy: therapistId,
        version: 1,
        editType: 'AI_GENERATED',
      },
    });

    // Audit log
    await this.auditService.log({
      userId: session.therapist.userId, // Use user ID from session
      action: AuditAction.AI_DRAFT_CREATED,
      region: 'US',
      metadata: {
        noteId: draftNote.id,
        sessionId,
        agentType: 'clinical_notes',
        contentLength: aiResponse.data.draftNote.content.length,
        aiMetadata: aiResponse.metadata,
      },
    });

    this.logger.log(
      `AI draft generated for session ${sessionId} by therapist ${therapistId} (note: ${draftNote.id})`,
    );

    return {
      noteId: draftNote.id,
      content: draftNote.content,
      status: draftNote.status,
      version: draftNote.version,
      metadata: aiResponse.metadata,
      message: 'This draft was generated by AI and requires your approval.',
    };
  }

  /**
   * STEP 16.2: Approve Draft
   * 
   * Rules:
   * - Therapist must own note
   * - Note must be in DRAFT status
   * - Therapist can edit before approving
   * - Creates version entry
   * - Marks note as APPROVED
   * - AI cannot modify after approval
   */
  async approveDraft(request: ApproveDraftRequest) {
    const { noteId, therapistId, editedContent } = request;

    // Validate note ownership
    const note = await this.prisma.sessionNote.findUnique({
      where: { id: noteId },
      include: { 
        session: true,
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

    if (note.therapistId !== therapistId) {
      this.logger.warn(
        `Therapist ${therapistId} attempted to approve note ${noteId} (not owner)`,
      );
      throw new ForbiddenException('You do not own this note');
    }

    if (note.status !== NoteStatus.DRAFT) {
      throw new BadRequestException('Only draft notes can be approved');
    }

    // If therapist edited content, use edited version
    const finalContent = editedContent || note.content;
    const wasEdited = !!editedContent && editedContent !== note.content;

    // Update note to APPROVED
    const approvedNote = await this.prisma.sessionNote.update({
      where: { id: noteId },
      data: {
        content: finalContent,
        status: NoteStatus.APPROVED,
        approvedAt: new Date(),
        ...(wasEdited && { version: note.version + 1 }),
      },
    });

    // Create version entry for approval (and edit if applicable)
    await this.prisma.noteVersion.create({
      data: {
        noteId,
        content: finalContent,
        editedBy: therapistId,
        version: approvedNote.version,
        editType: wasEdited ? 'THERAPIST_EDIT' : 'APPROVAL',
      },
    });

    // Audit log
    await this.auditService.log({
      userId: note.therapist.userId, // Use user ID
      action: AuditAction.AI_DRAFT_APPROVED,
      region: 'US',
      metadata: {
        noteId,
        sessionId: note.sessionId,
        wasEdited,
        finalVersion: approvedNote.version,
      },
    });

    this.logger.log(
      `Note ${noteId} approved by therapist ${therapistId} ${wasEdited ? '(with edits)' : ''}`,
    );

    return {
      noteId: approvedNote.id,
      status: approvedNote.status,
      version: approvedNote.version,
      approvedAt: approvedNote.approvedAt,
      message: 'Note approved and saved successfully.',
    };
  }

  /**
   * STEP 16.3: Edit Note
   * 
   * Rules:
   * - Therapist must own note
   * - Creates new version entry
   * - Sets status back to DRAFT (requires re-approval)
   * - Every modification tracked
   */
  async editNote(request: EditNoteRequest) {
    const { noteId, therapistId, content } = request;

    // Validate note ownership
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

    if (note.therapistId !== therapistId) {
      this.logger.warn(`Therapist ${therapistId} attempted to edit note ${noteId} (not owner)`);
      throw new ForbiddenException('You do not own this note');
    }

    // Update note (back to DRAFT if was APPROVED)
    const newVersion = note.version + 1;
    const updatedNote = await this.prisma.sessionNote.update({
      where: { id: noteId },
      data: {
        content,
        status: NoteStatus.DRAFT, // Requires re-approval
        version: newVersion,
        approvedAt: null, // Clear approval timestamp
      },
    });

    // Create version entry
    await this.prisma.noteVersion.create({
      data: {
        noteId,
        content,
        editedBy: therapistId,
        version: newVersion,
        editType: 'THERAPIST_EDIT',
      },
    });

    // Audit log
    await this.auditService.log({
      userId: note.therapist.userId, // Use user ID
      action: AuditAction.MANUAL_NOTE_CREATED,
      region: 'US',
      metadata: {
        noteId,
        sessionId: note.sessionId,
        previousVersion: note.version,
        newVersion,
      },
    });

    this.logger.log(
      `Note ${noteId} edited by therapist ${therapistId} (v${note.version} → v${newVersion})`,
    );

    return {
      noteId: updatedNote.id,
      status: updatedNote.status,
      version: updatedNote.version,
      message: 'Note edited. Requires re-approval before finalizing.',
    };
  }

  /**
   * STEP 16.4: Get Session Notes
   * 
   * Rules:
   * - Therapist can view all notes for their sessions
   * - Returns current note + version history
   * - AI cannot access unless explicitly requested for context
   */
  async getSessionNotes(sessionId: string, therapistId: string) {
    // Validate session ownership
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.therapistId !== therapistId) {
      throw new ForbiddenException('You do not own this session');
    }

    // Get all notes for session
    const notes = await this.prisma.sessionNote.findMany({
      where: { sessionId },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          include: {
            editor: {
              include: {
                user: {
                  select: { email: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return notes.map((note) => ({
      id: note.id,
      content: note.content,
      status: note.status,
      version: note.version,
      generatedBy: note.generatedBy,
      approvedAt: note.approvedAt,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      versionHistory: note.versions.map((v) => ({
        id: v.id,
        version: v.version,
        content: v.content,
        editType: v.editType,
        editedBy: v.editor.user.email,
        createdAt: v.createdAt,
      })),
    }));
  }

  /**
   * STEP 16.5: Get Note Version History
   * 
   * Rules:
   * - Therapist can view full history
   * - Shows all edits, approvals, AI generations
   * - Useful for audit trail
   */
  async getNoteVersionHistory(noteId: string, therapistId: string) {
    const note = await this.prisma.sessionNote.findUnique({
      where: { id: noteId },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          include: {
            editor: {
              include: {
                user: {
                  select: { email: true },
                },
              },
            },
          },
        },
      },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    if (note.therapistId !== therapistId) {
      throw new ForbiddenException('You do not own this note');
    }

    return {
      noteId: note.id,
      currentVersion: note.version,
      status: note.status,
      history: note.versions.map((v) => ({
        version: v.version,
        content: v.content,
        editType: v.editType,
        editedBy: v.editor.user.email,
        createdAt: v.createdAt,
      })),
    };
  }
}
