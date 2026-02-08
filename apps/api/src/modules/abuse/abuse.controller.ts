import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { AbuseService } from './abuse.service';
import { AbuseReason } from '@prisma/client';

class CreateAbuseReportDto {
  reportedUserId: string;
  reason: AbuseReason;
  description?: string;
  contextType?: string;
  contextId?: string;
  evidenceUrls?: string[];
}

class AcceptNoRefundPolicyDto {
  accepted: boolean;
}

@Controller('abuse')
@UseGuards(JwtAuthGuard, AccountStatusGuard)
export class AbuseController {
  constructor(private readonly abuseService: AbuseService) {}

  /**
   * Submit an abuse report
   * POST /abuse/report
   */
  @Post('report')
  async createReport(@Request() req, @Body() dto: CreateAbuseReportDto) {
    const reporterUserId = req.user.userId;

    // Validate reason
    if (!Object.values(AbuseReason).includes(dto.reason)) {
      throw new BadRequestException('Invalid abuse reason');
    }

    return this.abuseService.createReport({
      ...dto,
      reporterUserId,
    });
  }

  /**
   * Get my submitted reports
   * GET /abuse/my-reports
   */
  @Get('my-reports')
  async getMyReports(@Request() req) {
    const userId = req.user.userId;

    return this.abuseService.getUserReports(userId);
  }

  /**
   * Get my strikes
   * GET /abuse/my-strikes
   */
  @Get('my-strikes')
  async getMyStrikes(@Request() req) {
    const userId = req.user.userId;

    return this.abuseService.getUserStrikes(userId);
  }

  /**
   * Check if I've accepted no-refund policy
   * GET /abuse/no-refund-policy/status
   */
  @Get('no-refund-policy/status')
  async getNoRefundPolicyStatus(@Request() req) {
    const userId = req.user.userId;
    const accepted = await this.abuseService.hasAcceptedNoRefundPolicy(userId);

    return {
      accepted,
      message: accepted
        ? 'You have accepted the no-refund policy'
        : 'You must accept the no-refund policy before subscribing',
    };
  }

  /**
   * Accept no-refund policy
   * POST /abuse/no-refund-policy/accept
   */
  @Post('no-refund-policy/accept')
  async acceptNoRefundPolicy(@Request() req, @Body() dto: AcceptNoRefundPolicyDto) {
    if (!dto.accepted) {
      throw new BadRequestException('You must accept the policy');
    }

    const userId = req.user.userId;
    await this.abuseService.acceptNoRefundPolicy(userId);

    return {
      message: 'No-refund policy accepted successfully',
      acceptedAt: new Date(),
    };
  }
}
