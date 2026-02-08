import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { BetaService } from './beta.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';

class CreateTherapistInviteDto {
  email: string;
}

class CreateClientInviteDto {
  email: string;
}

class ValidateInviteDto {
  token: string;
}

@Controller('beta')
export class BetaController {
  constructor(private readonly betaService: BetaService) {}

  /**
   * Check if beta mode is active
   */
  @Get('status')
  getBetaStatus() {
    return {
      betaModeActive: this.betaService.isBetaModeActive(),
      message: this.betaService.isBetaModeActive()
        ? 'Platform is in invite-only beta mode'
        : 'Public registration is open',
    };
  }

  /**
   * Get beta statistics (admin only)
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getBetaStats() {
    return this.betaService.getBetaStats();
  }

  /**
   * Create therapist invite (admin only)
   */
  @Post('invite/therapist')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async inviteTherapist(
    @CurrentUser() user: any,
    @Body() dto: CreateTherapistInviteDto,
  ) {
    const result = await this.betaService.createTherapistInvite(
      dto.email,
      user.userId,
    );
    
    // In production, send email here
    
    return {
      success: true,
      message: 'Therapist invite created',
      ...result,
    };
  }

  /**
   * Create client invite (therapist only)
   */
  @Post('invite/client')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.THERAPIST)
  async inviteClient(
    @CurrentUser() user: any,
    @Body() dto: CreateClientInviteDto,
  ) {
    const result = await this.betaService.createClientInvite(
      dto.email,
      user.therapistId,
    );
    
    // In production, send email here
    
    return {
      success: true,
      message: 'Client invite created',
      ...result,
    };
  }

  /**
   * Validate invite token (public)
   */
  @Post('validate')
  async validateInvite(@Body() dto: ValidateInviteDto) {
    return this.betaService.validateInviteToken(dto.token);
  }

  /**
   * Get my pending invites
   */
  @Get('invites/me')
  @UseGuards(JwtAuthGuard)
  async getMyInvites(@CurrentUser() user: any) {
    return this.betaService.getPendingInvites(user.userId);
  }

  /**
   * Revoke invite
   */
  @Post('invites/:inviteId/revoke')
  @UseGuards(JwtAuthGuard)
  async revokeInvite(
    @CurrentUser() user: any,
    @Param('inviteId') inviteId: string,
  ) {
    await this.betaService.revokeInvite(inviteId, user.userId);
    return { success: true, message: 'Invite revoked' };
  }
}
