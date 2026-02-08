import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import { TherapistVerificationStatus } from '@prisma/client';

/**
 * Licensed Therapist Guard - SECURITY-CRITICAL
 * 
 * Purpose:
 * - Block unlicensed therapists from therapist-only actions
 * - Enforce verification status = APPROVED
 * - Check license not expired
 * 
 * Applied to:
 * - Session creation
 * - Booking acceptance
 * - Payment receipt
 * - Profile visibility
 * 
 * 🚫 NON-BYPASSABLE
 * 
 * Failure scenarios:
 * - No therapist profile → Blocked
 * - Status not APPROVED → Blocked
 * - License expired → Blocked
 */
@Injectable()
export class LicensedTherapistGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // User must exist
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // User must be a therapist
    if (user.role !== 'therapist') {
      throw new ForbiddenException('Therapist role required');
    }

    // Check for verification profile
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId: user.id },
    });

    if (!profile) {
      throw new ForbiddenException({
        message: 'Therapist verification required',
        error: 'NOT_VERIFIED',
        action: 'Apply for verification at /therapists/apply',
      });
    }

    // Check verification status
    if (profile.verificationStatus === TherapistVerificationStatus.PENDING) {
      throw new ForbiddenException({
        message: 'Application pending admin approval',
        error: 'VERIFICATION_PENDING',
        status: profile.verificationStatus,
      });
    }

    if (profile.verificationStatus === TherapistVerificationStatus.REJECTED) {
      throw new ForbiddenException({
        message: 'Application rejected',
        error: 'VERIFICATION_REJECTED',
        reason: profile.rejectionReason,
      });
    }

    if (profile.verificationStatus === TherapistVerificationStatus.SUSPENDED) {
      throw new ForbiddenException({
        message: 'License suspended',
        error: 'LICENSE_SUSPENDED',
        reason: profile.suspensionReason || 'License expired or suspended by admin',
      });
    }

    // Check license expiry
    if (profile.licenseExpiryDate <= new Date()) {
      throw new ForbiddenException({
        message: 'License expired',
        error: 'LICENSE_EXPIRED',
        expiryDate: profile.licenseExpiryDate,
      });
    }

    // All checks passed - therapist is verified and licensed
    return true;
  }
}
