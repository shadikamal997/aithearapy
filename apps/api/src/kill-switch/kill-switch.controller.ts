import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { KillSwitchService } from './kill-switch.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';

class DisableGlobalDto {
  reason: string;
}

class DisableRegionDto {
  reason: string;
}

class SetTherapistModeDto {
  mode: 'off' | 'assist' | 'suggest';
}

class SetClientAIDto {
  enabled: boolean;
}

@Controller('kill-switch')
@UseGuards(JwtAuthGuard)
export class KillSwitchController {
  constructor(private readonly killSwitchService: KillSwitchService) {}

  /**
   * Get current system status (admin only)
   */
  @Get('status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async getStatus() {
    return this.killSwitchService.getSystemStatus();
  }

  /**
   * Check if AI is enabled for specific context
   */
  @Get('check/:therapistId/:clientId')
  async checkAIEnabled(
    @CurrentUser() user: any,
    @Param('therapistId') therapistId: string,
    @Param('clientId') clientId: string,
  ) {
    return this.killSwitchService.isAIEnabled(
      user.region,
      therapistId,
      clientId,
    );
  }

  /**
   * ADMIN: Disable AI globally (EMERGENCY)
   */
  @Post('global/disable')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async disableGlobal(
    @CurrentUser() user: any,
    @Body() dto: DisableGlobalDto,
  ) {
    await this.killSwitchService.disableGlobalAI(user.userId, dto.reason);
    return { success: true, message: 'Global AI disabled' };
  }

  /**
   * ADMIN: Enable AI globally
   */
  @Post('global/enable')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async enableGlobal(@CurrentUser() user: any) {
    await this.killSwitchService.enableGlobalAI(user.userId);
    return { success: true, message: 'Global AI enabled' };
  }

  /**
   * ADMIN: Disable AI for region
   */
  @Post('region/:region/disable')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async disableRegion(
    @CurrentUser() user: any,
    @Param('region') region: string,
    @Body() dto: DisableRegionDto,
  ) {
    await this.killSwitchService.disableRegion(region, user.userId, dto.reason);
    return { success: true, message: `AI disabled for ${region}` };
  }

  /**
   * ADMIN: Enable AI for region
   */
  @Post('region/:region/enable')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async enableRegion(
    @CurrentUser() user: any,
    @Param('region') region: string,
  ) {
    await this.killSwitchService.enableRegion(region, user.userId);
    return { success: true, message: `AI enabled for ${region}` };
  }

  /**
   * THERAPIST: Set own AI mode
   */
  @Post('therapist/mode')
  @UseGuards(RolesGuard)
  @Roles(UserRole.THERAPIST)
  async setTherapistMode(
    @CurrentUser() user: any,
    @Body() dto: SetTherapistModeDto,
  ) {
    await this.killSwitchService.setTherapistAIMode(
      user.therapistId,
      dto.mode,
    );
    return { success: true, mode: dto.mode };
  }

  /**
   * THERAPIST: Toggle AI for client
   */
  @Post('client/:clientId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.THERAPIST)
  async setClientAI(
    @CurrentUser() user: any,
    @Param('clientId') clientId: string,
    @Body() dto: SetClientAIDto,
  ) {
    await this.killSwitchService.setClientAIEnabled(
      clientId,
      user.therapistId,
      dto.enabled,
    );
    return { success: true, enabled: dto.enabled };
  }
}
