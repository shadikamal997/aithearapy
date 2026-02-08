/**
 * STEP 6: Therapist Profile Controller (Therapist-only)
 * 
 * Protected endpoints for therapists to manage their own profiles.
 * 
 * Guards:
 * - JwtAuthGuard (must be logged in)
 * - AccountStatusGuard (account must be ACTIVE, not BANNED/SUSPENDED)
 * - RolesGuard (must be THERAPIST)
 */

import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { TherapistProfileService } from './therapist-profile.service';
import { UpdateTherapistProfileDto } from './dto/update-therapist-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('therapist/profile')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
@Roles('therapist')
export class TherapistProfileController {
  private readonly logger = new Logger(TherapistProfileController.name);

  constructor(private therapistProfileService: TherapistProfileService) {}

  /**
   * GET /therapist/profile
   * 
   * Get therapist's own profile
   */
  @Get()
  async getMyProfile(@Request() req) {
    const userId = req.user.userId;
    this.logger.log(`Therapist ${userId} fetching own profile`);
    return this.therapistProfileService.getMyProfile(userId);
  }

  /**
   * PUT /therapist/profile
   * 
   * Update therapist profile
   * 
   * Validation:
   * - Topics: At least 1 required
   * - Languages: At least 1 required
   * - Prices: Must be > 0
   * - Bio: Minimum 50 characters
   */
  @Put()
  async updateProfile(
    @Request() req,
    @Body() dto: UpdateTherapistProfileDto,
  ) {
    const userId = req.user.userId;
    this.logger.log(`Therapist ${userId} updating profile`);
    return this.therapistProfileService.updateProfile(userId, dto);
  }
}
