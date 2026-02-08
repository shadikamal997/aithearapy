/**
 * STEP 16: Session Notes Controller
 * 
 * Endpoints:
 * - POST /ai/generate-note-draft - Generate AI draft
 * - POST /notes/:id/approve - Approve draft
 * - PUT /notes/:id - Edit note
 * - GET /notes/session/:sessionId - Get session notes
 * - GET /notes/:id/history - Get version history
 */

import {
  Controller,
  Post,
  Put,
  Get,
  Param,
  Body,
  Request,
  UseGuards,
} from '@nestjs/common';
import { SessionNotesService } from './session-notes.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SessionNotesController {
  constructor(private readonly sessionNotesService: SessionNotesService) {}

  /**
   * Generate AI Draft
   * POST /ai/generate-note-draft
   * 
   * Body:
   * {
   *   "sessionId": "uuid",
   *   "therapistInput": "optional context"
   * }
   */
  @Post('ai/generate-note-draft')
  @Roles('therapist')
  async generateDraft(@Request() req, @Body() body: { sessionId: string; therapistInput?: string }) {
    return this.sessionNotesService.generateDraft({
      sessionId: body.sessionId,
      therapistId: req.user.therapistId, // From JWT
      therapistInput: body.therapistInput,
    });
  }

  /**
   * Approve Draft
   * POST /notes/:id/approve
   * 
   * Body (optional):
   * {
   *   "editedContent": "edited version before approval"
   * }
   */
  @Post('notes/:id/approve')
  @Roles('therapist')
  async approveDraft(@Request() req, @Param('id') noteId: string, @Body() body: { editedContent?: string }) {
    return this.sessionNotesService.approveDraft({
      noteId,
      therapistId: req.user.therapistId,
      editedContent: body.editedContent,
    });
  }

  /**
   * Edit Note
   * PUT /notes/:id
   * 
   * Body:
   * {
   *   "content": "updated content"
   * }
   */
  @Put('notes/:id')
  @Roles('therapist')
  async editNote(@Request() req, @Param('id') noteId: string, @Body() body: { content: string }) {
    return this.sessionNotesService.editNote({
      noteId,
      therapistId: req.user.therapistId,
      content: body.content,
    });
  }

  /**
   * Get Session Notes
   * GET /notes/session/:sessionId
   * 
   * Returns all notes for a session with version history
   */
  @Get('notes/session/:sessionId')
  @Roles('therapist')
  async getSessionNotes(@Request() req, @Param('sessionId') sessionId: string) {
    return this.sessionNotesService.getSessionNotes(sessionId, req.user.therapistId);
  }

  /**
   * Get Note Version History
   * GET /notes/:id/history
   * 
   * Returns full version history for a note
   */
  @Get('notes/:id/history')
  @Roles('therapist')
  async getNoteVersionHistory(@Request() req, @Param('id') noteId: string) {
    return this.sessionNotesService.getNoteVersionHistory(noteId, req.user.therapistId);
  }
}
