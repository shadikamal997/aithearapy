import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { TherapistVerificationService } from '../therapists/therapist-verification.service';
import { JwtAuthGuard, AccountStatusGuard } from '../auth/guards';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

/**
 * Admin Therapist Verification Controller - ADMIN ONLY
 * 
 * Endpoints for manual therapist verification:
 * - View pending applications
 * - Approve applications
 * - Reject applications
 * 
 * Security:
 * - All endpoints require ADMIN role
 * - All actions are audited
 */
@Controller('admin/therapists')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
export class AdminTherapistVerificationController {
  constructor(
    private verificationService: TherapistVerificationService,
  ) {}

  /**
   * Get all pending therapist applications
   * 
   * GET /admin/therapists/pending
   * 
   * Admin only
   */
  @Get('pending')
  @Roles(UserRole.admin)
  async getPendingApplications() {
    const applications = await this.verificationService.getPendingApplications();

    return {
      count: applications.length,
      applications,
    };
  }

  /**
   * Approve therapist application
   * 
   * POST /admin/therapists/:id/approve
   * 
   * Admin only
   * 
   * After approval:
   * - Therapist becomes visible
   * - Can create sessions
   * - Can accept bookings
   */
  @Post(':id/approve')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async approveApplication(
    @Param('id') profileId: string,
    @CurrentUser() user: any,
  ) {
    const profile = await this.verificationService.approveApplication(
      profileId,
      user.id,
    );

    return {
      message: 'Therapist application approved',
      profile: {
        id: profile.id,
        fullName: profile.fullName,
        licenseNumber: profile.licenseNumber,
        verificationStatus: profile.verificationStatus,
        verifiedAt: profile.verifiedAt,
        verifiedByAdminId: profile.verifiedByAdminId,
      },
    };
  }

  /**
   * Reject therapist application
   * 
   * POST /admin/therapists/:id/reject
   * 
   * Admin only
   * 
   * After rejection:
   * - Therapist remains invisible
   * - Can reapply after admin reset
   */
  @Post(':id/reject')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async rejectApplication(
    @Param('id') profileId: string,
    @CurrentUser() user: any,
    @Body() body: { reason: string },
  ) {
    const profile = await this.verificationService.rejectApplication(
      profileId,
      user.id,
      body.reason,
    );

    return {
      message: 'Therapist application rejected',
      profile: {
        id: profile.id,
        fullName: profile.fullName,
        licenseNumber: profile.licenseNumber,
        verificationStatus: profile.verificationStatus,
        rejectionReason: profile.rejectionReason,
      },
    };
  }
}
