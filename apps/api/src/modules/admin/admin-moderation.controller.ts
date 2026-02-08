import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { AbuseService } from '../abuse/abuse.service';

class ConfirmAbuseDto {
  severity: 'normal' | 'severe';
  reviewNotes?: string;
}

class DismissReportDto {
  reason: string;
}

@Controller('admin/moderation')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
@Roles(UserRole.admin)
export class AdminModerationController {
  constructor(private readonly abuseService: AbuseService) {}

  /**
   * Get all pending abuse reports
   * GET /admin/moderation/reports/pending
   */
  @Get('reports/pending')
  async getPendingReports() {
    return this.abuseService.getPendingReports();
  }

  /**
   * Get all reports for a specific user
   * GET /admin/moderation/users/:userId/reports
   */
  @Get('users/:userId/reports')
  async getUserReports(@Param('userId') userId: string) {
    return this.abuseService.getUserReports(userId);
  }

  /**
   * Get strikes for a specific user
   * GET /admin/moderation/users/:userId/strikes
   */
  @Get('users/:userId/strikes')
  async getUserStrikes(@Param('userId') userId: string) {
    const strikes = await this.abuseService.getUserStrikes(userId);
    const count = await this.abuseService.getStrikeCount(userId);

    return {
      count,
      strikes,
      nextStrikePunishment: this.getNextStrikePunishment(count),
    };
  }

  /**
   * Confirm abuse report and apply strike
   * POST /admin/moderation/reports/:reportId/confirm
   * 
   * Body:
   * - severity: 'normal' | 'severe'
   *   - normal: Applies 3-strike policy (1st=warning, 2nd=suspension, 3rd=ban)
   *   - severe: Immediate ban
   * - reviewNotes: Optional admin notes
   */
  @Post('reports/:reportId/confirm')
  async confirmAbuse(
    @Param('reportId') reportId: string,
    @Body() dto: ConfirmAbuseDto,
    @Request() req,
  ) {
    const adminId = req.user.userId;
    return this.abuseService.confirmAbuse(reportId, adminId, dto);
  }

  /**
   * Dismiss abuse report
   * POST /admin/moderation/reports/:reportId/dismiss
   */
  @Post('reports/:reportId/dismiss')
  async dismissReport(
    @Param('reportId') reportId: string,
    @Body() dto: DismissReportDto,
    @Request() req,
  ) {
    const adminId = req.user.userId;
    return this.abuseService.dismissReport(reportId, adminId, dto.reason);
  }

  /**
   * Helper to determine next punishment
   */
  private getNextStrikePunishment(currentStrikes: number): string {
    if (currentStrikes === 0) {
      return '1st strike: Warning';
    } else if (currentStrikes === 1) {
      return '2nd strike: Temporary Suspension';
    } else if (currentStrikes >= 2) {
      return '3rd strike: Permanent Ban';
    }
    return 'Unknown';
  }
}
