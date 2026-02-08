import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { GenerateDraftDto } from './dto/generate-draft.dto';

@Controller('sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.THERAPIST)
export class SessionsController {
  constructor(private sessionsService: SessionsService) {}

  /**
   * Create new session
   */
  @Post()
  createSession(@CurrentUser('id') therapistId: string, @Body() dto: CreateSessionDto) {
    return this.sessionsService.createSession(therapistId, dto);
  }

  /**
   * List therapist sessions
   */
  @Get()
  getTherapistSessions(
    @CurrentUser('id') therapistId: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.sessionsService.getTherapistSessions(therapistId, limit);
  }

  /**
   * Get single session
   */
  @Get(':id')
  getSession(@Param('id') sessionId: string, @CurrentUser('id') therapistId: string) {
    return this.sessionsService.getSession(sessionId, therapistId);
  }

  /**
   * Update session
   */
  @Put(':id')
  updateSession(
    @Param('id') sessionId: string,
    @CurrentUser('id') therapistId: string,
    @Body() dto: UpdateSessionDto,
  ) {
    return this.sessionsService.updateSession(sessionId, therapistId, dto);
  }

  /**
   * Complete session
   */
  @Post(':id/complete')
  completeSession(@Param('id') sessionId: string, @CurrentUser('id') therapistId: string) {
    return this.sessionsService.completeSession(sessionId, therapistId);
  }

  /**
   * Generate AI draft for session (ASYNC - Production)
   * 
   * CRITICAL: Creates draft, not final note
   * Returns immediately with job ID, draft appears later
   */
  @Post(':id/ai-draft-async')
  generateAiDraftAsync(
    @Param('id') sessionId: string,
    @CurrentUser('id') therapistId: string,
    @CurrentUser('country') country: string,
    @Body() dto: GenerateDraftDto,
  ) {
    return this.sessionsService.generateAiDraftAsync(sessionId, therapistId, country, dto);
  }

  /**
   * Generate AI draft for session (SYNC - Legacy)
   * 
   * DEPRECATED: Use /ai-draft-async in production
   * This blocks until AI completes
   */
  @Post(':id/ai-draft')
  generateAiDraft(
    @Param('id') sessionId: string,
    @CurrentUser('id') therapistId: string,
    @CurrentUser('country') country: string,
    @Body() dto: GenerateDraftDto,
  ) {
    return this.sessionsService.generateAiDraft(sessionId, therapistId, country, dto);
  }

  /**
   * Get job status (for polling async drafts)
   */
  @Get('jobs/:jobId/status')
  getDraftJobStatus(@Param('jobId') jobId: string) {
    return this.sessionsService.getDraftJobStatus(jobId);
  }

  /**
   * Get pending drafts for therapist
   */
  @Get('drafts/pending')
  getPendingDrafts(@CurrentUser('id') therapistId: string) {
    return this.sessionsService.getPendingDrafts(therapistId);
  }

  /**
   * Get all drafts for session
   */
  @Get(':id/drafts')
  getSessionDrafts(@Param('id') sessionId: string, @CurrentUser('id') therapistId: string) {
    return this.sessionsService.getSessionDrafts(sessionId, therapistId);
  }

  /**
   * Delete session (if no final notes)
   */
  @Delete(':id')
  deleteSession(@Param('id') sessionId: string, @CurrentUser('id') therapistId: string) {
    return this.sessionsService.deleteSession(sessionId, therapistId);
  }
}
