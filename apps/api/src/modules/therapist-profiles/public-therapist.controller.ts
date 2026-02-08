/**
 * STEP 6: Public Therapist Discovery Controller
 * 
 * Public endpoints for browsing and discovering therapists.
 * 
 * CRITICAL: Only returns VISIBLE therapists (isVisible = true).
 * 
 * Visibility = THERAPIST + ACTIVE + APPROVED (enforced by service).
 */

import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Logger,
  ParseIntPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import { TherapistProfileService } from './therapist-profile.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';

@Controller('therapists')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class PublicTherapistController {
  private readonly logger = new Logger(PublicTherapistController.name);

  constructor(private therapistProfileService: TherapistProfileService) {}

  /**
   * GET /therapists
   * 
   * Search therapists with filters
   * 
   * Query params:
   * - topicIds: string[] (comma-separated UUIDs)
   * - languageCodes: string[] (comma-separated codes: en,de,ar)
   * - minPrice: number
   * - maxPrice: number
   * - country: string (2-letter code)
   * - limit: number (default: 20)
   * - offset: number (default: 0)
   * 
   * Returns ONLY VISIBLE therapists.
   */
  @Get()
  async searchTherapists(
    @Query('topicIds') topicIds?: string,
    @Query('languageCodes') languageCodes?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('country') country?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    this.logger.log('Public therapist search request');

    const filters: any = {};

    if (topicIds) {
      filters.topicIds = topicIds.split(',').map((id) => id.trim());
    }

    if (languageCodes) {
      filters.languageCodes = languageCodes.split(',').map((code) => code.trim());
    }

    if (minPrice) {
      filters.minPrice = parseFloat(minPrice);
    }

    if (maxPrice) {
      filters.maxPrice = parseFloat(maxPrice);
    }

    if (country) {
      filters.country = country.toUpperCase();
    }

    if (limit) {
      filters.limit = parseInt(limit, 10);
    }

    if (offset) {
      filters.offset = parseInt(offset, 10);
    }

    return this.therapistProfileService.searchTherapists(filters);
  }

  /**
   * GET /therapists/:id
   * 
   * Get public profile of a specific therapist
   * 
   * Returns 404 if therapist is not visible (unverified, banned, etc.)
   */
  @Get(':id')
  async getPublicProfile(@Param('id', ParseUUIDPipe) therapistId: string) {
    this.logger.log(`Public profile request for therapist ${therapistId}`);
    return this.therapistProfileService.getPublicProfile(therapistId);
  }
}
