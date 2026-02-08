/**
 * STEP 18: Admin Dashboard Service
 * 
 * CORE RESPONSIBILITY:
 * - Therapist verification (approve/reject/suspend)
 * - Abuse moderation (confirm/dismiss with strikes)
 * - User enforcement (suspend/ban/reactivate)
 * - Review moderation (approve/reject)
 * - Room management (deactivate/reactivate)
 * - Topic & language control
 * - Comprehensive audit logging
 * 
 * CRITICAL RULES:
 * - Only ADMIN role can access
 * - All actions are logged (no exceptions)
 * - No destructive deletes (only status changes)
 * - Admin cannot access live audio
 * - Admin cannot modify AI output
 * - Admin cannot override recording rules
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import {
  TherapistVerificationStatus,
  AbuseStatus,
  ReviewStatus,
  AccountStatus,
} from '@prisma/client';

interface AdminActionParams {
  adminId: string;
  actionType: string;
  targetType: string;
  targetId: string;
  reason?: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // AUDIT LOGGING (MANDATORY FOR ALL ACTIONS)
  // ============================================

  private async logAdminAction(params: AdminActionParams) {
    await this.prisma.adminActionLog.create({
      data: {
        adminId: params.adminId,
        actionType: params.actionType,
        targetType: params.targetType,
        targetId: params.targetId,
        reason: params.reason,
        metadata: params.metadata as any,
        ipAddress: params.ipAddress,
      },
    });

    this.logger.log(
      `Admin ${params.adminId} performed ${params.actionType} on ${params.targetType} ${params.targetId}`,
    );
  }

  // ============================================
  // 1. THERAPIST VERIFICATION CONTROL
  // ============================================

  async getPendingTherapists() {
    return this.prisma.therapistProfile.findMany({
      where: {
        verificationStatus: TherapistVerificationStatus.PENDING,
      },
      include: {
        user: {
          select: {
            email: true,
            createdAt: true,
            country: true,
          },
        },
        therapist: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async approveTherapist(therapistProfileId: string, adminId: string, reason?: string) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: therapistProfileId },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    if (profile.verificationStatus !== TherapistVerificationStatus.PENDING) {
      throw new BadRequestException('Therapist is not pending verification');
    }

    const updatedProfile = await this.prisma.therapistProfile.update({
      where: { id: therapistProfileId },
      data: {
        verificationStatus: TherapistVerificationStatus.APPROVED,
        verifiedAt: new Date(),
        verifiedByAdminId: adminId,
        isVisible: true, // Approved therapists become visible
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'THERAPIST_APPROVED',
      targetType: 'therapist',
      targetId: therapistProfileId,
      reason,
      metadata: {
        therapistUserId: profile.userId,
        licenseNumber: profile.licenseNumber,
      },
    });

    this.logger.log(`Therapist ${therapistProfileId} approved by admin ${adminId}`);

    return updatedProfile;
  }

  async rejectTherapist(therapistProfileId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Rejection reason is required');
    }

    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: therapistProfileId },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    const updatedProfile = await this.prisma.therapistProfile.update({
      where: { id: therapistProfileId },
      data: {
        verificationStatus: TherapistVerificationStatus.REJECTED,
        rejectionReason: reason,
        isVisible: false,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'THERAPIST_REJECTED',
      targetType: 'therapist',
      targetId: therapistProfileId,
      reason,
      metadata: {
        therapistUserId: profile.userId,
        licenseNumber: profile.licenseNumber,
      },
    });

    this.logger.log(`Therapist ${therapistProfileId} rejected by admin ${adminId}`);

    return updatedProfile;
  }

  async suspendTherapist(therapistProfileId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Suspension reason is required');
    }

    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: therapistProfileId },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    const updatedProfile = await this.prisma.therapistProfile.update({
      where: { id: therapistProfileId },
      data: {
        verificationStatus: TherapistVerificationStatus.SUSPENDED,
        suspensionReason: reason,
        isVisible: false,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'THERAPIST_SUSPENDED',
      targetType: 'therapist',
      targetId: therapistProfileId,
      reason,
      metadata: {
        therapistUserId: profile.userId,
        previousStatus: profile.verificationStatus,
      },
    });

    this.logger.log(`Therapist ${therapistProfileId} suspended by admin ${adminId}`);

    return updatedProfile;
  }

  // ============================================
  // 2. ABUSE MODERATION CONTROL
  // ============================================

  async getPendingAbuseReports() {
    return this.prisma.abuseReport.findMany({
      where: {
        status: AbuseStatus.PENDING,
      },
      include: {
        reporter: {
          select: { email: true, role: true },
        },
        reportedUser: {
          select: { email: true, role: true, accountStatus: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async confirmAbuseReport(reportId: string, adminId: string, addStrike: boolean, reason?: string) {
    const report = await this.prisma.abuseReport.findUnique({
      where: { id: reportId },
      include: { reportedUser: true },
    });

    if (!report) {
      throw new NotFoundException('Abuse report not found');
    }

    if (report.status !== AbuseStatus.PENDING) {
      throw new BadRequestException('Abuse report already reviewed');
    }

    // Update report status
    const updatedReport = await this.prisma.abuseReport.update({
      where: { id: reportId },
      data: {
        status: AbuseStatus.CONFIRMED,
        reviewedAt: new Date(),
        reviewedBy: adminId,
      },
    });

    // Add strike if requested
    if (addStrike) {
      // Get strike count to determine strike number
      const strikeCount = await this.prisma.userStrike.count({
        where: { userId: report.reportedUserId },
      });

      const nextStrikeNumber = strikeCount + 1;
      let actionTaken = 'WARNING';
      
      if (nextStrikeNumber >= 5) {
        actionTaken = 'BANNED';
      } else if (nextStrikeNumber >= 3) {
        actionTaken = 'SUSPENDED';
      }

      await this.prisma.userStrike.create({
        data: {
          userId: report.reportedUserId,
          reason: report.reason,
          abuseReportId: report.id,
          issuedBy: adminId,
          strikeNumber: nextStrikeNumber,
          actionTaken,
        },
      });

      // Auto-suspend at 3 strikes, auto-ban at 5 strikes
      if (nextStrikeNumber >= 5) {
        await this.banUser(report.reportedUserId, adminId, `Automatic ban: ${nextStrikeNumber} strikes`);
      } else if (nextStrikeNumber >= 3) {
        await this.suspendUser(report.reportedUserId, adminId, `Automatic suspension: ${nextStrikeNumber} strikes`);
      }
    }

    await this.logAdminAction({
      adminId,
      actionType: 'ABUSE_CONFIRMED',
      targetType: 'abuse_report',
      targetId: reportId,
      reason,
      metadata: {
        reportedUserId: report.reportedUserId,
        reportReason: report.reason,
        strikeAdded: addStrike,
      },
    });

    this.logger.log(`Abuse report ${reportId} confirmed by admin ${adminId} (strike: ${addStrike})`);

    return updatedReport;
  }

  async dismissAbuseReport(reportId: string, adminId: string, reason?: string) {
    const report = await this.prisma.abuseReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      throw new NotFoundException('Abuse report not found');
    }

    if (report.status !== AbuseStatus.PENDING) {
      throw new BadRequestException('Abuse report already reviewed');
    }

    const updatedReport = await this.prisma.abuseReport.update({
      where: { id: reportId },
      data: {
        status: AbuseStatus.DISMISSED,
        reviewedAt: new Date(),
        reviewedBy: adminId,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'ABUSE_DISMISSED',
      targetType: 'abuse_report',
      targetId: reportId,
      reason,
      metadata: {
        reportedUserId: report.reportedUserId,
        reportReason: report.reason,
      },
    });

    this.logger.log(`Abuse report ${reportId} dismissed by admin ${adminId}`);

    return updatedReport;
  }

  // ============================================
  // 3. USER ENFORCEMENT CONTROL
  // ============================================

  async suspendUser(userId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Suspension reason is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === 'admin') {
      throw new ForbiddenException('Cannot suspend admin users');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.SUSPENDED,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'USER_SUSPENDED',
      targetType: 'user',
      targetId: userId,
      reason,
      metadata: {
        userEmail: user.email,
        userRole: user.role,
        previousStatus: user.accountStatus,
      },
    });

    this.logger.log(`User ${userId} suspended by admin ${adminId}`);

    return updatedUser;
  }

  async banUser(userId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Ban reason is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === 'admin') {
      throw new ForbiddenException('Cannot ban admin users');
    }

    // Ban user
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.BANNED,
        banReason: reason,
        bannedAt: new Date(),
      },
    });

    // Note: Room access revocation would be handled separately if needed
    // For now, banned status prevents access through middleware/guards

    await this.logAdminAction({
      adminId,
      actionType: 'USER_BANNED',
      targetType: 'user',
      targetId: userId,
      reason,
      metadata: {
        userEmail: user.email,
        userRole: user.role,
        previousStatus: user.accountStatus,
      },
    });

    this.logger.log(`User ${userId} banned by admin ${adminId}`);

    return updatedUser;
  }

  async reactivateUser(userId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Reactivation reason is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.accountStatus === AccountStatus.ACTIVE) {
      throw new BadRequestException('User is already active');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.ACTIVE,
        banReason: null,
        bannedAt: null,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'USER_REACTIVATED',
      targetType: 'user',
      targetId: userId,
      reason,
      metadata: {
        userEmail: user.email,
        previousStatus: user.accountStatus,
      },
    });

    this.logger.log(`User ${userId} reactivated by admin ${adminId}`);

    return updatedUser;
  }

  // ============================================
  // 4. REVIEW MODERATION
  // ============================================

  async getPendingReviews() {
    return this.prisma.review.findMany({
      where: {
        status: ReviewStatus.PENDING,
      },
      include: {
        patient: {
          select: { email: true },
        },
        therapist: {
          select: { email: true },
        },
        session: {
          select: { scheduledAt: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async approveReview(reviewId: string, adminId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.status !== ReviewStatus.PENDING) {
      throw new BadRequestException('Review already reviewed');
    }

    const updatedReview = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        status: ReviewStatus.APPROVED,
        moderatedBy: adminId,
        moderatedAt: new Date(),
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'REVIEW_APPROVED',
      targetType: 'review',
      targetId: reviewId,
      metadata: {
        therapistId: review.therapistId,
        rating: review.rating,
      },
    });

    this.logger.log(`Review ${reviewId} approved by admin ${adminId}`);

    return updatedReview;
  }

  async rejectReview(reviewId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Rejection reason is required');
    }

    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.status !== ReviewStatus.PENDING) {
      throw new BadRequestException('Review already reviewed');
    }

    const updatedReview = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        status: ReviewStatus.REJECTED,
        moderatedBy: adminId,
        moderatedAt: new Date(),
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'REVIEW_REJECTED',
      targetType: 'review',
      targetId: reviewId,
      reason,
      metadata: {
        therapistId: review.therapistId,
        rating: review.rating,
      },
    });

    this.logger.log(`Review ${reviewId} rejected by admin ${adminId}`);

    return updatedReview;
  }

  // ============================================
  // 5. ROOM MANAGEMENT
  // ============================================

  async deactivateRoom(roomId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Deactivation reason is required');
    }

    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    const updatedRoom = await this.prisma.room.update({
      where: { id: roomId },
      data: {
        isActive: false,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'ROOM_DEACTIVATED',
      targetType: 'room',
      targetId: roomId,
      reason,
      metadata: {
        roomType: room.type,
        roomName: room.name,
      },
    });

    this.logger.log(`Room ${roomId} deactivated by admin ${adminId}`);

    return updatedRoom;
  }

  async reactivateRoom(roomId: string, adminId: string, reason: string) {
    if (!reason) {
      throw new BadRequestException('Reactivation reason is required');
    }

    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    const updatedRoom = await this.prisma.room.update({
      where: { id: roomId },
      data: {
        isActive: true,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'ROOM_REACTIVATED',
      targetType: 'room',
      targetId: roomId,
      reason,
      metadata: {
        roomType: room.type,
        roomName: room.name,
      },
    });

    this.logger.log(`Room ${roomId} reactivated by admin ${adminId}`);

    return updatedRoom;
  }

  // ============================================
  // 6. TOPIC & LANGUAGE CONTROL
  // ============================================

  async createTopic(name: string, categoryId: string, adminId: string) {
    const topic = await this.prisma.topic.create({
      data: {
        name,
        categoryId,
        isActive: true,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'TOPIC_CREATED',
      targetType: 'topic',
      targetId: topic.id,
      metadata: {
        topicName: name,
      },
    });

    return topic;
  }

  async deactivateTopic(topicId: string, adminId: string) {
    const topic = await this.prisma.topic.update({
      where: { id: topicId },
      data: { isActive: false },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'TOPIC_DEACTIVATED',
      targetType: 'topic',
      targetId: topicId,
      metadata: {
        topicName: topic.name,
      },
    });

    return topic;
  }

  async activateTopic(topicId: string, adminId: string) {
    const topic = await this.prisma.topic.update({
      where: { id: topicId },
      data: { isActive: true },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'TOPIC_ACTIVATED',
      targetType: 'topic',
      targetId: topicId,
      metadata: {
        topicName: topic.name,
      },
    });

    return topic;
  }

  async createLanguage(code: string, name: string, nativeName: string, adminId: string) {
    const language = await this.prisma.language.create({
      data: {
        code,
        name,
        nativeName,
        isActive: true,
      },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'LANGUAGE_CREATED',
      targetType: 'language',
      targetId: code,
      metadata: {
        languageName: name,
      },
    });

    return language;
  }

  async deactivateLanguage(code: string, adminId: string) {
    const language = await this.prisma.language.update({
      where: { code },
      data: { isActive: false },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'LANGUAGE_DEACTIVATED',
      targetType: 'language',
      targetId: code,
      metadata: {
        languageName: language.name,
      },
    });

    return language;
  }

  async activateLanguage(code: string, adminId: string) {
    const language = await this.prisma.language.update({
      where: { code },
      data: { isActive: true },
    });

    await this.logAdminAction({
      adminId,
      actionType: 'LANGUAGE_ACTIVATED',
      targetType: 'language',
      targetId: code,
      metadata: {
        languageName: language.name,
      },
    });

    return language;
  }

  // ============================================
  // 7. ADMIN AUDIT LOG QUERIES
  // ============================================

  async getAdminLogs(filters?: {
    adminId?: string;
    actionType?: string;
    targetType?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }) {
    return this.prisma.adminActionLog.findMany({
      where: {
        ...(filters?.adminId && { adminId: filters.adminId }),
        ...(filters?.actionType && { actionType: filters.actionType }),
        ...(filters?.targetType && { targetType: filters.targetType }),
        ...(filters?.startDate && { createdAt: { gte: filters.startDate } }),
        ...(filters?.endDate && { createdAt: { lte: filters.endDate } }),
      },
      include: {
        admin: {
          select: {
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 100,
    });
  }

  async getAdminStats() {
    const [
      pendingTherapists,
      pendingReports,
      pendingReviews,
      bannedUsers,
      suspendedUsers,
      totalAdminActions,
    ] = await Promise.all([
      this.prisma.therapistProfile.count({
        where: { verificationStatus: TherapistVerificationStatus.PENDING },
      }),
      this.prisma.abuseReport.count({
        where: { status: AbuseStatus.PENDING },
      }),
      this.prisma.review.count({
        where: { status: ReviewStatus.PENDING },
      }),
      this.prisma.user.count({
        where: { accountStatus: AccountStatus.BANNED },
      }),
      this.prisma.user.count({
        where: { accountStatus: AccountStatus.SUSPENDED },
      }),
      this.prisma.adminActionLog.count(),
    ]);

    return {
      pendingTherapists,
      pendingReports,
      pendingReviews,
      bannedUsers,
      suspendedUsers,
      totalAdminActions,
    };
  }
}
