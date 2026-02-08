/**
 * Approvals Controller
 * 
 * Handles HTTP endpoints for AI draft approval/rejection workflow.
 * Matches Step 5 API contracts exactly.
 * 
 * CRITICAL: These endpoints control what becomes permanent records.
 * Only approved content reaches session_notes.
 */

import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Logger,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import {
  ApproveDraftDto,
  RejectDraftDto,
  ApprovalResponseDto,
  RejectionResponseDto,
} from './dto/approvals.dto';

@Controller('ai-drafts')
export class ApprovalsController {
  private readonly logger = new Logger(ApprovalsController.name);

  constructor(private readonly approvalsService: ApprovalsService) {}

  /**
   * Approve AI draft (with or without edits)
   * POST /ai-drafts/:id/approve
   * 
   * Role: Therapist only
   * 
   * WORKFLOW:
   * 1. Verify therapist owns session
   * 2. Check if already processed
   * 3. Safety scan on final content
   * 4. Create approval record
   * 5. Create session note
   * 6. Log to audit trail
   */
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approveDraft(
    @Param('id') draftId: string,
    @Body() dto: ApproveDraftDto,
    @Req() request: any,
  ): Promise<ApprovalResponseDto> {
    // TODO: Extract therapistId from JWT once auth is implemented
    const therapistId = request.body?.therapistId || request.query?.therapistId;

    this.logger.log(`Approving draft ${draftId}`);

    const result = await this.approvalsService.approveDraft({
      draftId,
      therapistId,
      finalContent: dto.finalContent,
      requireSafetyConfirmation: dto.requireSafetyConfirmation,
    });

    return {
      noteId: result.sessionNote?.id || '',
      status: 'approved',
      approvedAt: result.approval.approvedAt.toISOString(),
    };
  }

  /**
   * Reject AI draft
   * POST /ai-drafts/:id/reject
   * 
   * Role: Therapist only
   * 
   * WORKFLOW:
   * 1. Verify therapist owns session
   * 2. Check if already processed
   * 3. Create rejection record
   * 4. Log to audit trail
   * 5. No data moves to session_notes
   */
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectDraft(
    @Param('id') draftId: string,
    @Body() dto: RejectDraftDto,
    @Req() request: any,
  ): Promise<RejectionResponseDto> {
    // TODO: Extract therapistId from JWT once auth is implemented
    const therapistId = request.body?.therapistId || request.query?.therapistId;

    this.logger.log(`Rejecting draft ${draftId}`);

    const result = await this.approvalsService.rejectDraft({
      draftId,
      therapistId,
      reason: dto.reason,
    });

    return {
      status: 'rejected',
      rejectedAt: result.approval.approvedAt.toISOString(),
      message: 'Draft rejected successfully. No data was saved to session notes.',
    };
  }

  /**
   * Get draft details
   * GET /ai-drafts/:id
   * 
   * Returns draft with approval status.
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async getDraft(
    @Param('id') draftId: string,
    @Req() request: any,
  ) {
    // TODO: Extract therapistId from JWT once auth is implemented
    const therapistId = request.body?.therapistId || request.query?.therapistId;

    this.logger.log(`Fetching draft ${draftId}`);

    const draft = await this.approvalsService.getDraft(draftId, therapistId);

    return {
      success: true,
      draft,
    };
  }
}
