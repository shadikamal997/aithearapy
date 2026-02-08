import { Controller, Get, Query, UseGuards, Param } from '@nestjs/common';
import { MetricsService } from './metrics.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';

@Controller('metrics')
@UseGuards(JwtAuthGuard)
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  /**
   * Get therapist's own metrics
   */
  @Get('therapist/me')
  @UseGuards(RolesGuard)
  @Roles(UserRole.THERAPIST)
  async getMyMetrics(
    @CurrentUser() user: any,
    @Query('period') period: 'day' | 'week' | 'month' = 'week',
  ) {
    return this.metricsService.getTherapistMetrics(user.therapistId, period);
  }

  /**
   * Get specific therapist metrics (admin only)
   */
  @Get('therapist/:therapistId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async getTherapistMetrics(
    @Param('therapistId') therapistId: string,
    @Query('period') period: 'day' | 'week' | 'month' = 'week',
  ) {
    return this.metricsService.getTherapistMetrics(therapistId, period);
  }

  /**
   * Get client metrics (therapist or admin)
   */
  @Get('client/:clientId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.THERAPIST, UserRole.ADMIN)
  async getClientMetrics(
    @Param('clientId') clientId: string,
    @Query('period') period: 'day' | 'week' | 'month' = 'week',
  ) {
    return this.metricsService.getClientMetrics(clientId, period);
  }

  /**
   * Get system-wide metrics (admin only)
   */
  @Get('system')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async getSystemMetrics(
    @Query('period') period: 'day' | 'week' | 'month' = 'week',
  ) {
    return this.metricsService.getSystemMetrics(period);
  }
}
