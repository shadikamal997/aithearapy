/**
 * STEP 8: Review Controller (Patient Endpoints)
 * 
 * Patients create reviews after completed sessions.
 * Patients can view their own review history.
 * 
 * Guards:
 * - JwtAuthGuard: Must be authenticated
 * - AccountStatusGuard: Account must be ACTIVE
 * - RolesGuard: Must be PATIENT role
 */

import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ReviewService } from './review.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReportReviewDto } from './dto/report-review.dto';

@Controller('reviews')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class ReviewController {
  private readonly logger = new Logger(ReviewController.name);

  constructor(private reviewService: ReviewService) {}

  /**
   * POST /reviews
   * 
   * Create a review after completing a session.
   * 
   * PATIENT-ONLY
   * 
   * Validates:
   * - Session exists
   * - Session is completed
   * - Session belongs to patient
   * - No existing review for session
   */
  @Post()
  @UseGuards(RolesGuard)
  @Roles('patient')
  async createReview(@Request() req, @Body() dto: CreateReviewDto) {
    this.logger.log(`Patient ${req.user.userId} creating review`);

    return this.reviewService.createReview(
      req.user.userId,
      dto.sessionId,
      dto.rating,
      dto.comment,
    );
  }

  /**
   * GET /reviews/my-reviews
   * 
   * Get patient's own review history.
   * 
   * PATIENT-ONLY
   */
  @Get('my-reviews')
  @UseGuards(RolesGuard)
  @Roles('patient')
  async getMyReviews(@Request() req) {
    this.logger.log(`Patient ${req.user.userId} fetching their reviews`);

    return this.reviewService.getReviewsByPatient(req.user.userId);
  }

  /**
   * POST /reviews/:id/report
   * 
   * Report a review for abuse.
   * 
   * Any authenticated user can report.
   */
  @Post(':id/report')
  async reportReview(
    @Request() req,
    @Body() dto: ReportReviewDto,
  ) {
    this.logger.log(`User ${req.user.userId} reporting review`);

    return this.reviewService.reportReview(
      req.params.id,
      req.user.userId,
      dto.reason,
      dto.description,
    );
  }
}
