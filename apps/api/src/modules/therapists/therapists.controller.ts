import {
  Controller,
  Get,
  Post,
  Body,
  Logger,
  HttpCode,
  HttpStatus,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TherapistsService } from './therapists.service';
import { TherapistVerificationService } from './therapist-verification.service';
import { AiSettingsDto, UpdateAiSettingsDto } from './dto/ai-settings.dto';
import { JwtAuthGuard, AccountStatusGuard } from '../auth/guards';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

/**
 * Therapists Controller
 * Handles therapist-specific settings, preferences, and verification
 */
@Controller('therapists')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class TherapistsController {
  private readonly logger = new Logger(TherapistsController.name);

  constructor(
    private readonly therapistsService: TherapistsService,
    private readonly verificationService: TherapistVerificationService,
  ) {}

  /**
   * Get AI settings
   * GET /therapists/me/ai-settings
   * 
   * Returns therapist's AI configuration
   */
  @Get('me/ai-settings')
  @HttpCode(HttpStatus.OK)
  async getAiSettings(@Req() request: any): Promise<AiSettingsDto> {
    // TODO: Extract therapistId from JWT once auth is implemented
    const therapistId = request.body?.therapistId || request.query?.therapistId;

    this.logger.log(`Fetching AI settings for therapist ${therapistId}`);

    return this.therapistsService.getAiSettings(therapistId);
  }

  /**
   * Update AI settings
   * POST /therapists/me/ai-settings
   * 
   * Allows therapist to control their AI preferences
   */
  @Post('me/ai-settings')
  @HttpCode(HttpStatus.OK)
  async updateAiSettings(
    @Body() dto: UpdateAiSettingsDto,
    @Req() request: any,
  ): Promise<AiSettingsDto> {
    // TODO: Extract therapistId from JWT once auth is implemented
    const therapistId = request.body?.therapistId || request.query?.therapistId;

    this.logger.log(`Updating AI settings for therapist ${therapistId}`);

    return this.therapistsService.updateAiSettings(therapistId, dto);
  }

  // ============================================
  // 🔒 THERAPIST VERIFICATION ENDPOINTS
  // ============================================

  /**
   * Submit therapist verification application
   * 
   * POST /therapists/apply
   * 
   * Requirements:
   * - User must be authenticated
   * - User must have role THERAPIST
   * - Cannot reapply unless status is REJECTED
   */
  @Post('apply')
  @HttpCode(HttpStatus.OK)
  async applyForVerification(
    @CurrentUser() user: any,
    @Body()
    body: {
      fullName: string;
      country: string;
      licenseNumber: string;
      licenseAuthority: string;
      licenseDocumentUrl: string;
      identityDocumentUrl: string;
      licenseExpiryDate: string;
    },
  ) {
    const profile = await this.verificationService.applyForVerification(
      user.id,
      {
        ...body,
        licenseExpiryDate: new Date(body.licenseExpiryDate),
      },
    );

    return {
      message: 'Application submitted successfully',
      status: 'Application is pending admin approval',
      profile: {
        id: profile.id,
        fullName: profile.fullName,
        licenseNumber: profile.licenseNumber,
        licenseAuthority: profile.licenseAuthority,
        licenseExpiryDate: profile.licenseExpiryDate,
        verificationStatus: profile.verificationStatus,
        createdAt: profile.createdAt,
      },
    };
  }

  /**
   * Get current therapist verification status
   * 
   * GET /therapists/me/status
   */
  @Get('me/status')
  async getMyStatus(@CurrentUser() user: any) {
    return this.verificationService.getProfileStatus(user.id);
  }

  /**
   * Get all visible (approved) therapists
   * 
   * GET /therapists
   * 
   * Returns only therapists with verificationStatus = APPROVED
   */
  @Get()
  async getVisibleTherapists() {
    return this.verificationService.getVisibleTherapists();
  }
}
