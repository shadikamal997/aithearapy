import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SafetyService } from './safety.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole, RiskLevel } from '@therapy-platform/shared';

@Controller('safety')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SafetyController {
  constructor(private safetyService: SafetyService) {}

  /**
   * Get safety flags for specific client
   * 
   * Therapist only - see flags for their clients
   */
  @Get('clients/:clientId/flags')
  @Roles(UserRole.THERAPIST)
  async getClientFlags(
    @Param('clientId') clientId: string,
    @CurrentUser('id') therapistId: string,
  ) {
    return this.safetyService.getClientFlags(clientId, therapistId);
  }

  /**
   * Get all safety flags for therapist's clients
   * 
   * Optional filter by risk level
   */
  @Get('flags')
  @Roles(UserRole.THERAPIST)
  async getTherapistFlags(
    @CurrentUser('id') therapistId: string,
    @Query('level') level?: RiskLevel,
  ) {
    return this.safetyService.getTherapistFlags(therapistId, level);
  }

  /**
   * Resolve safety flag (therapist manual override)
   * 
   * CRITICAL: Therapist decides when to resume AI
   */
  @Post('flags/:flagId/resolve')
  @Roles(UserRole.THERAPIST)
  async resolveFlag(
    @Param('flagId') flagId: string,
    @CurrentUser('id') therapistId: string,
    @Body() resolution: {
      resumeAI: boolean;
      notes?: string;
    },
  ) {
    return this.safetyService.resolveFlag(flagId, therapistId, resolution);
  }

  /**
   * Manually create safety flag
   * 
   * Therapist can flag clients manually
   */
  @Post('clients/:clientId/flags')
  @Roles(UserRole.THERAPIST)
  async createManualFlag(
    @Param('clientId') clientId: string,
    @CurrentUser('id') therapistId: string,
    @Body() data: {
      level: RiskLevel;
      note: string;
    },
  ) {
    return this.safetyService.createFlag({
      clientId,
      level: data.level,
      source: 'therapist' as any,
      note: data.note,
    });
  }

  /**
   * Check if AI is blocked for client
   */
  @Get('clients/:clientId/ai-status')
  @Roles(UserRole.THERAPIST)
  async getAIStatus(@Param('clientId') clientId: string) {
    const isBlocked = await this.safetyService.isAIBlocked(clientId);
    return {
      aiBlocked: isBlocked,
      message: isBlocked
        ? 'AI interactions paused due to safety concerns'
        : 'AI interactions active',
    };
  }
}
