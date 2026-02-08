/**
 * STEP 8: Admin Review Controller (Moderation Endpoints)
 * 
 * Admins moderate reviews (approve/reject).
 * 
 * Guards:
 * - JwtAuthGuard: Must be authenticated
 * - AccountStatusGuard: Account must be ACTIVE
 * - RolesGuard: Must be ADMIN role
 */

import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import { ReviewService } from './review.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ModerateReviewDto } from './dto/moderate-review.dto';

@Controller('admin/reviews')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
@Roles('admin')
export class AdminReviewController {
  private readonly logger = new Logger(AdminReviewController.name);

  constructor(private reviewService: ReviewService) {}

  /**
   * GET /admin/reviews/pending
   * 
   * Get all pending reviews awaiting moderation.
   * 
   * ADMIN-ONLY
   */
  @Get('pending')
  async getPendingReviews(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    this.logger.log('Admin fetching pending reviews');

    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const parsedOffset = offset ? parseInt(offset, 10) : 0;

    return this.reviewService.getPendingReviews(parsedLimit, parsedOffset);
  }

  /**
   * POST /admin/reviews/:id/moderate
   * 
   * Approve or reject a review.
   * 
   * ADMIN-ONLY
   */
  @Post(':id/moderate')
  async moderateReview(
    @Param('id', ParseUUIDPipe) reviewId: string,
    @Request() req,
    @Body() dto: ModerateReviewDto,
  ) {
    this.logger.log(
      `Admin ${req.user.userId} moderating review ${reviewId}: ${dto.decision}`,
    );

    return this.reviewService.moderateReview(
      reviewId,
      req.user.userId,
      dto.decision,
      dto.reason,
    );
  }

  /**
   * GET /admin/reviews/:id
   * 
   * Get a specific review (admin view with all details).
   * 
   * ADMIN-ONLY
   */
  @Get(':id')
  async getReview(
    @Param('id', ParseUUIDPipe) reviewId: string,
    @Request() req,
  ) {
    this.logger.log(`Admin ${req.user.userId} fetching review ${reviewId}`);

    return this.reviewService.getReview(reviewId, req.user.userId);
  }
}
