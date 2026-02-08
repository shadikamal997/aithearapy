import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { NotesService } from './notes.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';
import { ApproveDraftDto } from './dto/approve-draft.dto';
import { RejectDraftDto } from './dto/reject-draft.dto';
import { CreateManualNoteDto } from './dto/create-manual-note.dto';

@Controller('notes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.THERAPIST)
export class NotesController {
  constructor(private notesService: NotesService) {}

  /**
   * Approve AI draft
   * 
   * CRITICAL: Transaction creates approval + final note
   */
  @Post('ai-drafts/:id/approve')
  approveDraft(
    @Param('id') draftId: string,
    @CurrentUser('id') therapistId: string,
    @Body() dto: ApproveDraftDto,
  ) {
    return this.notesService.approveDraft(draftId, therapistId, dto);
  }

  /**
   * Reject AI draft
   */
  @Post('ai-drafts/:id/reject')
  rejectDraft(
    @Param('id') draftId: string,
    @CurrentUser('id') therapistId: string,
    @Body() dto: RejectDraftDto,
  ) {
    return this.notesService.rejectDraft(draftId, therapistId, dto);
  }

  /**
   * Create manual note (no AI)
   */
  @Post('sessions/:sessionId/manual')
  createManualNote(
    @Param('sessionId') sessionId: string,
    @CurrentUser('id') therapistId: string,
    @Body() dto: CreateManualNoteDto,
  ) {
    return this.notesService.createManualNote(sessionId, therapistId, dto);
  }

  /**
   * Get final notes for session
   */
  @Get('sessions/:sessionId')
  getSessionNotes(@Param('sessionId') sessionId: string, @CurrentUser('id') therapistId: string) {
    return this.notesService.getSessionNotes(sessionId, therapistId);
  }

  /**
   * Get single note
   */
  @Get(':id')
  getNote(@Param('id') noteId: string, @CurrentUser('id') therapistId: string) {
    return this.notesService.getNote(noteId, therapistId);
  }

  /**
   * Get approval statistics
   */
  @Get('stats/approvals')
  getApprovalStats(@CurrentUser('id') therapistId: string) {
    return this.notesService.getApprovalStats(therapistId);
  }

  /**
   * Update note (24h window)
   */
  @Put(':id')
  updateNote(
    @Param('id') noteId: string,
    @CurrentUser('id') therapistId: string,
    @Body('content') content: string,
  ) {
    return this.notesService.updateNote(noteId, therapistId, content);
  }
}
