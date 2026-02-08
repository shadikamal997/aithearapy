import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { TherapistVerificationStatus } from '@prisma/client';

/**
 * Therapist Verification Service - SECURITY-CRITICAL
 * 
 * Purpose:
 * - Therapist application submission
 * - Admin approval/rejection workflow
 * - License expiry enforcement
 * - Visibility control (APPROVED only)
 * 
 * Security:
 * - Unverified therapists are completely invisible
 * - Only admins can approve/reject
 * - License expiry auto-suspends
 * - All actions audited
 */
@Injectable()
export class TherapistVerificationService {
  constructor(private prisma: PrismaService) {}

  /**
   * Submit therapist application
   * 
   * Requirements:
   * - User must have role THERAPIST
   * - Cannot reapply if already has profile (unless rejected)
   * - All required documents must be provided
   * 
   * After submission: verificationStatus = PENDING
   */
  async applyForVerification(
    userId: string,
    data: {
      fullName: string;
      country: string;
      licenseNumber: string;
      licenseAuthority: string;
      licenseDocumentUrl: string;
      identityDocumentUrl: string;
      licenseExpiryDate: Date;
    },
  ) {
    // Verify user is a therapist
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { therapist: true, therapistProfile: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role !== 'therapist') {
      throw new ForbiddenException('Only therapists can apply for verification');
    }

    // Check if therapist record exists
    if (!user.therapist) {
      throw new BadRequestException('Therapist profile not found');
    }

    // Check if already has a profile
    if (user.therapistProfile) {
      // Can only reapply if rejected
      if (user.therapistProfile.verificationStatus !== TherapistVerificationStatus.REJECTED) {
        throw new BadRequestException(
          `Cannot reapply. Current status: ${user.therapistProfile.verificationStatus}`,
        );
      }
    }

    // Validate license expiry date
    if (new Date(data.licenseExpiryDate) <= new Date()) {
      throw new BadRequestException('License expiry date must be in the future');
    }

    // Create or update profile
    const profile = await this.prisma.therapistProfile.upsert({
      where: { userId },
      create: {
        userId,
        therapistId: user.therapist.id,
        fullName: data.fullName,
        country: data.country,
        licenseNumber: data.licenseNumber,
        licenseAuthority: data.licenseAuthority,
        licenseDocumentUrl: data.licenseDocumentUrl,
        identityDocumentUrl: data.identityDocumentUrl,
        licenseExpiryDate: data.licenseExpiryDate,
        verificationStatus: TherapistVerificationStatus.PENDING,
      },
      update: {
        fullName: data.fullName,
        country: data.country,
        licenseNumber: data.licenseNumber,
        licenseAuthority: data.licenseAuthority,
        licenseDocumentUrl: data.licenseDocumentUrl,
        identityDocumentUrl: data.identityDocumentUrl,
        licenseExpiryDate: data.licenseExpiryDate,
        verificationStatus: TherapistVerificationStatus.PENDING,
        verifiedAt: null,
        verifiedByAdminId: null,
        rejectionReason: null,
      },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId,
        agent: 'system',
        action: 'THERAPIST_APPLICATION_SUBMITTED',
        region: user.region,
        metadata: {
          profileId: profile.id,
          licenseNumber: data.licenseNumber,
          licenseAuthority: data.licenseAuthority,
          country: data.country,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return profile;
  }

  /**
   * Get pending therapist applications (ADMIN ONLY)
   */
  async getPendingApplications() {
    return this.prisma.therapistProfile.findMany({
      where: {
        verificationStatus: TherapistVerificationStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            createdAt: true,
          },
        },
        therapist: {
          select: {
            id: true,
            specialization: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  /**
   * Approve therapist application (ADMIN ONLY)
   * 
   * After approval:
   * - verificationStatus = APPROVED
   * - Therapist becomes visible
   * - Can create sessions, accept bookings
   */
  async approveApplication(profileId: string, adminId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: profileId },
      include: { user: true },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    if (profile.verificationStatus !== TherapistVerificationStatus.PENDING) {
      throw new BadRequestException(
        `Cannot approve. Current status: ${profile.verificationStatus}`,
      );
    }

    // Approve the profile
    const updated = await this.prisma.therapistProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: TherapistVerificationStatus.APPROVED,
        verifiedAt: new Date(),
        verifiedByAdminId: adminId,
      },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: profile.userId,
        agent: 'admin',
        action: 'THERAPIST_APPROVED',
        region: profile.user.region,
        metadata: {
          profileId,
          adminId,
          licenseNumber: profile.licenseNumber,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return updated;
  }

  /**
   * Reject therapist application (ADMIN ONLY)
   * 
   * After rejection:
   * - verificationStatus = REJECTED
   * - Therapist remains invisible
   * - Can reapply after admin reset
   */
  async rejectApplication(
    profileId: string,
    adminId: string,
    reason: string,
  ) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { id: profileId },
      include: { user: true },
    });

    if (!profile) {
      throw new NotFoundException('Therapist profile not found');
    }

    if (profile.verificationStatus !== TherapistVerificationStatus.PENDING) {
      throw new BadRequestException(
        `Cannot reject. Current status: ${profile.verificationStatus}`,
      );
    }

    // Reject the profile
    const updated = await this.prisma.therapistProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: TherapistVerificationStatus.REJECTED,
        rejectionReason: reason,
      },
    });

    // Audit log
    await this.prisma.aiActivityLog.create({
      data: {
        userId: profile.userId,
        agent: 'admin',
        action: 'THERAPIST_REJECTED',
        region: profile.user.region,
        metadata: {
          profileId,
          adminId,
          reason,
          licenseNumber: profile.licenseNumber,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return updated;
  }

  /**
   * Check if therapist is verified and licensed
   * 
   * Returns true only if:
   * - Profile exists
   * - verificationStatus === APPROVED
   * - License not expired
   */
  async isTherapistVerified(userId: string): Promise<boolean> {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      return false;
    }

    // Check verification status
    if (profile.verificationStatus !== TherapistVerificationStatus.APPROVED) {
      return false;
    }

    // Check license expiry
    if (profile.licenseExpiryDate <= new Date()) {
      return false;
    }

    return true;
  }

  /**
   * Get therapist profile status
   */
  async getProfileStatus(userId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      include: {
        verifiedByAdmin: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    if (!profile) {
      return {
        hasProfile: false,
        status: null,
        canApply: true,
      };
    }

    const isExpired = profile.licenseExpiryDate <= new Date();

    return {
      hasProfile: true,
      status: profile.verificationStatus,
      canApply: profile.verificationStatus === TherapistVerificationStatus.REJECTED,
      isExpired,
      profile: {
        fullName: profile.fullName,
        licenseNumber: profile.licenseNumber,
        licenseAuthority: profile.licenseAuthority,
        licenseExpiryDate: profile.licenseExpiryDate,
        verifiedAt: profile.verifiedAt,
        verifiedBy: profile.verifiedByAdmin?.email,
        rejectionReason: profile.rejectionReason,
        suspensionReason: profile.suspensionReason,
      },
    };
  }

  /**
   * Suspend therapist due to license expiry (AUTOMATIC)
   * 
   * Called by scheduled job
   * Admin must manually reinstate after renewal
   */
  async suspendExpiredLicenses() {
    const now = new Date();

    // Find all approved therapists with expired licenses
    const expiredProfiles = await this.prisma.therapistProfile.findMany({
      where: {
        verificationStatus: TherapistVerificationStatus.APPROVED,
        licenseExpiryDate: {
          lte: now,
        },
      },
      include: { user: true },
    });

    if (expiredProfiles.length === 0) {
      return { suspended: 0, profiles: [] };
    }

    // Suspend each one
    const results: any[] = [];
    for (const profile of expiredProfiles) {
      const updated = await this.prisma.therapistProfile.update({
        where: { id: profile.id },
        data: {
          verificationStatus: TherapistVerificationStatus.SUSPENDED,
          suspensionReason: `License expired on ${profile.licenseExpiryDate.toISOString()}`,
        },
      });

      // Audit log
      await this.prisma.aiActivityLog.create({
        data: {
          userId: profile.userId,
          agent: 'system',
          action: 'THERAPIST_LICENSE_EXPIRED',
          region: profile.user.region,
          metadata: {
            profileId: profile.id,
            licenseNumber: profile.licenseNumber,
            expiryDate: profile.licenseExpiryDate.toISOString(),
            timestamp: now.toISOString(),
          },
        },
      });

      results.push(updated);
    }

    return {
      suspended: results.length,
      profiles: results,
    };
  }

  /**
   * Get all visible (approved) therapists
   * 
   * VISIBILITY RULE:
   * - PENDING → Hidden
   * - REJECTED → Hidden
   * - SUSPENDED → Hidden
   * - APPROVED + Not Expired → Visible
   */
  async getVisibleTherapists() {
    return this.prisma.therapistProfile.findMany({
      where: {
        verificationStatus: TherapistVerificationStatus.APPROVED,
        licenseExpiryDate: {
          gt: new Date(),
        },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
        therapist: {
          select: {
            id: true,
            specialization: true,
            aiMode: true,
          },
        },
      },
    });
  }
}
