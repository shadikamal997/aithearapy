import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { BanService } from '../users/ban.service';
import {
  AbuseReason,
  AbuseStatus,
  AccountStatus,
  UserRole,
} from '@prisma/client';

interface CreateReportDto {
  reportedUserId: string;
  reporterUserId?: string;
  reason: AbuseReason;
  description?: string;
  contextType?: string;
  contextId?: string;
  evidenceUrls?: string[];
}

interface ConfirmAbuseDto {
  severity: 'normal' | 'severe';
  reviewNotes?: string;
}

@Injectable()
export class AbuseService {
  constructor(
    private prisma: PrismaService,
    private banService: BanService,
  ) {}

  /**
   * Submit an abuse report
   * Users can report other users for abusive behavior
   */
  async createReport(data: CreateReportDto) {
    const { reportedUserId, reporterUserId, reason, description, contextType, contextId, evidenceUrls } = data;

    // Cannot report yourself
    if (reporterUserId && reportedUserId === reporterUserId) {
      throw new BadRequestException('You cannot report yourself');
    }

    // Verify reported user exists
    const reportedUser = await this.prisma.user.findUnique({
      where: { id: reportedUserId },
    });

    if (!reportedUser) {
      throw new NotFoundException('Reported user not found');
    }

    // Create the report
    const report = await this.prisma.abuseReport.create({
      data: {
        reportedUserId,
        reporterUserId,
        reason,
        description,
        contextType,
        contextId,
        evidenceUrls: evidenceUrls || [],
        status: AbuseStatus.PENDING,
      },
      include: {
        reportedUser: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
        reporter: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    // Get reporter's region for audit log
    const reporterRegion = reporterUserId 
      ? (await this.prisma.user.findUnique({ where: { id: reporterUserId }, select: { region: true } }))?.region || 'US'
      : 'US';

    // Log the report submission
    await this.prisma.aiActivityLog.create({
      data: {
        userId: reporterUserId || 'system',
        action: 'abuse_report_submitted',
        region: reporterRegion,
        metadata: {
          reportId: report.id,
          reportedUserId,
          reason,
          contextType,
        },
      },
    });

    return report;
  }

  /**
   * Admin confirms abuse report and applies strike
   * Implements 3-strike policy:
   * - 1st strike: Warning
   * - 2nd strike: Temporary suspension
   * - 3rd strike: Permanent ban
   * - Severe abuse: Immediate ban
   */
  async confirmAbuse(reportId: string, adminId: string, data: ConfirmAbuseDto) {
    const { severity, reviewNotes } = data;

    // Get the report
    const report = await this.prisma.abuseReport.findUnique({
      where: { id: reportId },
      include: {
        reportedUser: true,
      },
    });

    if (!report) {
      throw new NotFoundException('Abuse report not found');
    }

    if (report.status !== AbuseStatus.PENDING && report.status !== AbuseStatus.UNDER_REVIEW) {
      throw new BadRequestException('Report has already been reviewed');
    }

    const userId = report.reportedUserId;

    // For severe abuse: immediate ban
    if (severity === 'severe') {
      // Ban the user
      await this.banService.banUser(
        userId,
        adminId,
        `Severe abuse: ${report.reason}`,
      );

      // Terminate subscription (no refund)
      await this.terminateSubscription(userId, adminId);

      // Create strike record
      const strike = await this.prisma.userStrike.create({
        data: {
          userId,
          reason: `Severe abuse: ${report.reason} - ${report.description || 'No description'}`,
          abuseReportId: reportId,
          issuedBy: adminId,
          strikeNumber: 1,
          actionTaken: 'BANNED',
        },
      });

      // Update report status
      await this.prisma.abuseReport.update({
        where: { id: reportId },
        data: {
          status: AbuseStatus.CONFIRMED,
          reviewedAt: new Date(),
          reviewedBy: adminId,
          reviewNotes: reviewNotes || 'Severe abuse - immediate ban',
        },
      });

      // Get admin region for audit log
      const adminRegion = (await this.prisma.user.findUnique({ where: { id: adminId }, select: { region: true } }))?.region || 'US';

      // Log the action
      await this.prisma.aiActivityLog.create({
        data: {
          userId: adminId,
          action: 'severe_abuse_confirmed',
          region: adminRegion,
          metadata: {
            reportId,
            userId,
            reason: report.reason,
            strikeId: strike.id,
            actionTaken: 'BANNED',
          },
        },
      });

      return {
        report,
        strike,
        action: 'BANNED',
        message: 'User permanently banned for severe abuse',
      };
    }

    // For normal abuse: apply strike policy
    const currentStrikes = await this.getStrikeCount(userId);
    const newStrikeNumber = currentStrikes + 1;

    let actionTaken: string = 'UNKNOWN';
    let actionMessage: string = 'Action pending';

    if (newStrikeNumber === 1) {
      // 1st strike: Warning
      actionTaken = 'WARNING';
      actionMessage = 'First strike - warning issued';

      // Notify user
      await this.prisma.notification.create({
        data: {
          userId,
          type: 'abuse_warning',
          message: `You have received a warning for ${report.reason}. Further violations may result in suspension or ban.`,
          metadata: {
            reportId,
            strikeNumber: 1,
          },
        },
      });
    } else if (newStrikeNumber === 2) {
      // 2nd strike: Temporary suspension
      actionTaken = 'SUSPENDED';
      actionMessage = 'Second strike - account suspended';

      await this.banService.suspendUser(
        userId,
        `Second strike: ${report.reason}`,
      );

      // Notify user
      await this.prisma.notification.create({
        data: {
          userId,
          type: 'account_suspended',
          message: `Your account has been suspended due to repeated violations. This is your second strike.`,
          metadata: {
            reportId,
            strikeNumber: 2,
          },
        },
      });
    } else if (newStrikeNumber >= 3) {
      // 3rd strike: Permanent ban
      actionTaken = 'BANNED';
      actionMessage = 'Third strike - permanently banned';

      await this.banService.banUser(
        userId,
        adminId,
        `Third strike: ${report.reason}`,
      );

      // Terminate subscription (no refund)
      await this.terminateSubscription(userId, adminId);

      // Notify user
      await this.prisma.notification.create({
        data: {
          userId,
          type: 'account_banned',
          message: `Your account has been permanently banned due to repeated violations. This is your third strike.`,
          metadata: {
            reportId,
            strikeNumber: 3,
          },
        },
      });
    }

    // Create strike record
    const strike = await this.prisma.userStrike.create({
      data: {
        userId,
        reason: `${report.reason}: ${report.description || 'No description'}`,
        abuseReportId: reportId,
        issuedBy: adminId,
        strikeNumber: newStrikeNumber,
        actionTaken,
      },
    });

    // Update report status
    await this.prisma.abuseReport.update({
      where: { id: reportId },
      data: {
        status: AbuseStatus.CONFIRMED,
        reviewedAt: new Date(),
        reviewedBy: adminId,
        reviewNotes,
      },
    });

    // Get admin region for audit log
    const adminRegion = (await this.prisma.user.findUnique({ where: { id: adminId }, select: { region: true } }))?.region || 'US';

    // Log the action
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'abuse_confirmed',
        region: adminRegion,
        metadata: {
          reportId,
          userId,
          reason: report.reason,
          strikeId: strike.id,
          strikeNumber: newStrikeNumber,
          actionTaken,
        },
      },
    });

    return {
      report,
      strike,
      action: actionTaken,
      message: actionMessage,
      strikeNumber: newStrikeNumber,
    };
  }

  /**
   * Admin dismisses abuse report
   */
  async dismissReport(reportId: string, adminId: string, reason?: string) {
    const report = await this.prisma.abuseReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      throw new NotFoundException('Abuse report not found');
    }

    if (report.status !== AbuseStatus.PENDING && report.status !== AbuseStatus.UNDER_REVIEW) {
      throw new BadRequestException('Report has already been reviewed');
    }

    // Update report status
    const updated = await this.prisma.abuseReport.update({
      where: { id: reportId },
      data: {
        status: AbuseStatus.DISMISSED,
        reviewedAt: new Date(),
        reviewedBy: adminId,
        reviewNotes: reason || 'Dismissed by admin',
      },
    });

    // Get admin region for audit log
    const adminRegion = (await this.prisma.user.findUnique({ where: { id: adminId }, select: { region: true } }))?.region || 'US';

    // Log the action
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'abuse_report_dismissed',
        region: adminRegion,
        metadata: {
          reportId,
          reportedUserId: report.reportedUserId,
          reason,
        },
      },
    });

    return updated;
  }

  /**
   * Get pending abuse reports (admin only)
   */
  async getPendingReports() {
    return this.prisma.abuseReport.findMany({
      where: {
        status: {
          in: [AbuseStatus.PENDING, AbuseStatus.UNDER_REVIEW],
        },
      },
      include: {
        reportedUser: {
          select: {
            id: true,
            email: true,
            role: true,
            accountStatus: true,
          },
        },
        reporter: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get all reports for a specific user
   */
  async getUserReports(userId: string) {
    return this.prisma.abuseReport.findMany({
      where: {
        reportedUserId: userId,
      },
      include: {
        reporter: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get strike count for a user
   */
  async getStrikeCount(userId: string): Promise<number> {
    return this.prisma.userStrike.count({
      where: { userId },
    });
  }

  /**
   * Get all strikes for a user
   */
  async getUserStrikes(userId: string) {
    return this.prisma.userStrike.findMany({
      where: { userId },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  /**
   * Terminate user subscription with no refund
   * Called automatically when user is banned
   */
  private async terminateSubscription(userId: string, adminId: string) {
    // Get admin region for audit log
    const adminRegion = (await this.prisma.user.findUnique({ where: { id: adminId }, select: { region: true } }))?.region || 'US';

    // Note: This will need to be updated when subscription model is implemented
    // For now, we'll log the action
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminId,
        action: 'subscription_terminated',
        region: adminRegion,
        metadata: {
          targetUserId: userId,
          reason: 'User banned - no refund policy',
          refundable: false,
          timestamp: new Date().toISOString(),
        },
      },
    });

    // TODO: When subscription model is implemented:
    // await this.prisma.subscription.update({
    //   where: { userId },
    //   data: {
    //     status: 'CANCELLED',
    //     refundable: false,
    //     cancelledAt: new Date(),
    //     cancellationReason: 'Account banned',
    //   },
    // });
  }

  /**
   * Check if user has accepted no-refund policy
   */
  async hasAcceptedNoRefundPolicy(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { acceptedNoRefundPolicy: true },
    });

    return user?.acceptedNoRefundPolicy || false;
  }

  /**
   * Record user acceptance of no-refund policy
   */
  async acceptNoRefundPolicy(userId: string) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        acceptedNoRefundPolicy: true,
        noRefundPolicyAcceptedAt: new Date(),
      },
    });

    // Get user region for audit log
    const userRegion = (await this.prisma.user.findUnique({ where: { id: userId }, select: { region: true } }))?.region || 'US';

    // Log acceptance
    await this.prisma.aiActivityLog.create({
      data: {
        userId,
        action: 'no_refund_policy_accepted',
        region: userRegion,
        metadata: {
          timestamp: new Date().toISOString(),
        },
      },
    });

    return updated;
  }
}
