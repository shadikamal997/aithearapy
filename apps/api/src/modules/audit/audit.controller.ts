import {
  Controller,
  Get,
  Query,
  UseGuards,
  Param,
} from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';
import { AuditQueryDto } from './dto/audit-query.dto';

@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private auditService: AuditService) {}

  /**
   * Get audit logs
   * 
   * ACCESS CONTROL:
   * - Therapist: Only their own logs
   * - Admin: System-wide access
   */
  @Get('logs')
  @Roles(UserRole.THERAPIST, UserRole.ADMIN)
  async getAuditLogs(
    @CurrentUser() user: any,
    @Query() query: AuditQueryDto,
  ) {
    return this.auditService.findLogs(user, query);
  }

  /**
   * Get audit statistics
   * 
   * Therapist: Only their own stats
   * Admin: Can specify userId
   */
  @Get('stats')
  @Roles(UserRole.THERAPIST, UserRole.ADMIN)
  async getStats(
    @CurrentUser() user: any,
    @Query('userId') userId?: string,
  ) {
    const targetUserId = user.role === 'admin' && userId ? userId : user.id;
    return this.auditService.getStats(targetUserId);
  }

  /**
   * Get recent activity
   * 
   * Useful for "What did the AI do recently?" dashboard
   */
  @Get('recent')
  @Roles(UserRole.THERAPIST, UserRole.ADMIN)
  async getRecentActivity(
    @CurrentUser() user: any,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.getRecentActivity(user.id, limit);
  }

  /**
   * Admin-only: Get stats for any user
   */
  @Get('stats/:userId')
  @Roles(UserRole.ADMIN)
  async getUserStats(@Param('userId') userId: string) {
    return this.auditService.getStats(userId);
  }

  /**
   * Admin-only: Get recent activity for any user
   */
  @Get('recent/:userId')
  @Roles(UserRole.ADMIN)
  async getUserRecentActivity(
    @Param('userId') userId: string,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.getRecentActivity(userId, limit);
  }
}
