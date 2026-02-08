/**
 * STEP 14: Subscription Service
 * 
 * Manages patient-only room access through:
 * - Monthly subscriptions ($25/month)
 * - 24-hour day passes ($3)
 * 
 * SECURITY:
 * - Server-side pricing (never trust frontend)
 * - Automatic expiration enforcement
 * - Ban enforcement (immediate termination)
 * - No refunds after abuse ban
 */

import { Injectable, Logger, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { AccessType, AccountStatus } from '@prisma/client';
import {
  CreateSubscriptionRequest,
  CreateSubscriptionResponse,
  CreateDayPassRequest,
  CreateDayPassResponse,
  AccessValidation,
  UserAccessStatus,
  SUBSCRIPTION_PRICE,
  DAY_PASS_PRICE,
  calculateSubscriptionEndDate,
  calculateDayPassEndDate,
  isAccessValid,
  calculateRemainingDays,
} from './subscription.types';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Create subscription ($25/month)
   * 
   * Flow:
   * 1. Validate user accepts no-refund policy
   * 2. Check if already has active access
   * 3. Create payment intent with provider
   * 4. On webhook confirmation, create access record
   * 
   * SECURITY:
   * - Price fetched from constants (server-side)
   * - No refund after ban policy enforced
   */
  async createSubscription(
    request: CreateSubscriptionRequest,
    requestingUserId: string,
  ): Promise<CreateSubscriptionResponse> {
    const { userId, idempotencyKey } = request;

    // Validate user can only create for themselves
    if (userId !== requestingUserId) {
      throw new ForbiddenException('You can only create subscriptions for yourself');
    }

    // Fetch user with no-refund policy acceptance
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) throw new NotFoundException('User not found');

    if (user.accountStatus === AccountStatus.BANNED) {
      throw new ForbiddenException('Banned users cannot purchase access');
    }

    if (!user.acceptedNoRefundPolicy) {
      throw new ForbiddenException(
        'You must accept the no-refund policy before purchasing. No refunds will be issued if your account is banned for abuse.',
      );
    }

    // Check for existing active access
    const existingAccess = await this.findActiveAccess(userId);
    if (existingAccess) {
      // If already has subscription, prevent duplicate
      if (existingAccess.accessType === AccessType.SUBSCRIPTION) {
        throw new BadRequestException('You already have an active subscription');
      }
      // If has day pass, subscription takes priority - notify user
      this.logger.log(`User ${userId} has day pass, upgrading to subscription`);
    }

    // Check idempotency (prevent double purchase)
    if (idempotencyKey) {
      const existing = await this.prisma.patientRoomAccess.findFirst({
        where: {
          userId,
          paymentId: idempotencyKey,
        },
      });
      if (existing) {
        this.logger.warn(`Duplicate subscription attempt: ${idempotencyKey}`);
        return this.mapAccessToResponse(existing, SUBSCRIPTION_PRICE);
      }
    }

    // MOCK: Call payment provider (Stripe, PayPal, etc.)
    // TODO: Replace with real payment provider API
    const mockProviderPaymentId = `sub_mock_${Date.now()}`;
    const mockCheckoutUrl = `https://payment-provider.com/checkout/${mockProviderPaymentId}`;

    // Calculate dates
    const startsAt = new Date();
    const endsAt = calculateSubscriptionEndDate(startsAt);

    // Create access record (PENDING until webhook confirms)
    const access = await this.prisma.patientRoomAccess.create({
      data: {
        userId,
        accessType: AccessType.SUBSCRIPTION,
        startsAt,
        endsAt,
        isActive: false, // Will be activated by webhook
        paymentId: idempotencyKey || mockProviderPaymentId,
      },
    });

    // Audit log
    await this.audit.log({
      userId,
      agent: 'user',
      action: AuditAction.SUBSCRIPTION_CREATED,
      region: user.country,
      metadata: {
        accessId: access.id,
        price: SUBSCRIPTION_PRICE,
        startsAt,
        endsAt,
        durationDays: 30,
      },
    });

    this.logger.log(`Subscription created: ${access.id} for user ${userId} - $${SUBSCRIPTION_PRICE}/month`);

    return {
      accessId: access.id,
      accessType: AccessType.SUBSCRIPTION,
      price: SUBSCRIPTION_PRICE,
      startsAt,
      endsAt,
      checkoutUrl: mockCheckoutUrl,
      providerPaymentId: mockProviderPaymentId,
    };
  }

  /**
   * Confirm subscription payment (webhook handler)
   * 
   * SECURITY:
   * - Verify webhook signature (not implemented in mock)
   * - Activate access only after payment confirmed
   */
  async confirmSubscriptionPayment(accessId: string, providerPaymentId: string): Promise<void> {
    const access = await this.prisma.patientRoomAccess.findUnique({
      where: { id: accessId },
      include: { user: true },
    });

    if (!access) throw new NotFoundException('Access record not found');

    if (access.isActive) {
      this.logger.warn(`Subscription already active: ${accessId}`);
      return; // Idempotent
    }

    // Activate access
    await this.prisma.patientRoomAccess.update({
      where: { id: accessId },
      data: { isActive: true },
    });

    // Audit log
    await this.audit.log({
      userId: access.userId,
      agent: 'system',
      action: AuditAction.SUBSCRIPTION_CREATED,
      region: access.user.country,
      metadata: {
        accessId,
        providerPaymentId,
        activated: true,
      },
    });

    this.logger.log(`Subscription activated: ${accessId}`);
  }

  /**
   * Create day pass ($3 / 24 hours)
   * 
   * Flow:
   * 1. Validate user accepts no-refund policy
   * 2. Check if already has subscription (priority)
   * 3. Create payment intent
   * 4. On webhook, create 24h access
   */
  async createDayPass(
    request: CreateDayPassRequest,
    requestingUserId: string,
  ): Promise<CreateDayPassResponse> {
    const { userId, idempotencyKey } = request;

    // Validate user can only create for themselves
    if (userId !== requestingUserId) {
      throw new ForbiddenException('You can only purchase day passes for yourself');
    }

    // Fetch user
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) throw new NotFoundException('User not found');

    if (user.accountStatus === AccountStatus.BANNED) {
      throw new ForbiddenException('Banned users cannot purchase access');
    }

    if (!user.acceptedNoRefundPolicy) {
      throw new ForbiddenException(
        'You must accept the no-refund policy before purchasing. No refunds will be issued if your account is banned for abuse.',
      );
    }

    // Check for existing subscription
    const existingAccess = await this.findActiveAccess(userId);
    if (existingAccess && existingAccess.accessType === AccessType.SUBSCRIPTION) {
      throw new BadRequestException('You already have a subscription - day pass not needed');
    }

    // Check idempotency
    if (idempotencyKey) {
      const existing = await this.prisma.patientRoomAccess.findFirst({
        where: {
          userId,
          paymentId: idempotencyKey,
        },
      });
      if (existing) {
        this.logger.warn(`Duplicate day pass attempt: ${idempotencyKey}`);
        return this.mapAccessToResponse(existing, DAY_PASS_PRICE);
      }
    }

    // MOCK: Call payment provider
    const mockProviderPaymentId = `daypass_mock_${Date.now()}`;
    const mockCheckoutUrl = `https://payment-provider.com/checkout/${mockProviderPaymentId}`;

    // Calculate dates
    const startsAt = new Date();
    const endsAt = calculateDayPassEndDate(startsAt);

    // Create access record
    const access = await this.prisma.patientRoomAccess.create({
      data: {
        userId,
        accessType: AccessType.DAY_PASS,
        startsAt,
        endsAt,
        isActive: false, // Will be activated by webhook
        paymentId: idempotencyKey || mockProviderPaymentId,
      },
    });

    // Audit log
    await this.audit.log({
      userId,
      agent: 'user',
      action: AuditAction.DAY_PASS_PURCHASED,
      region: user.country,
      metadata: {
        accessId: access.id,
        price: DAY_PASS_PRICE,
        startsAt,
        endsAt,
        durationHours: 24,
      },
    });

    this.logger.log(`Day pass created: ${access.id} for user ${userId} - $${DAY_PASS_PRICE}/24h`);

    return {
      accessId: access.id,
      accessType: AccessType.DAY_PASS,
      price: DAY_PASS_PRICE,
      startsAt,
      endsAt,
      checkoutUrl: mockCheckoutUrl,
      providerPaymentId: mockProviderPaymentId,
    };
  }

  /**
   * Confirm day pass payment (webhook handler)
   */
  async confirmDayPassPayment(accessId: string, providerPaymentId: string): Promise<void> {
    const access = await this.prisma.patientRoomAccess.findUnique({
      where: { id: accessId },
      include: { user: true },
    });

    if (!access) throw new NotFoundException('Access record not found');

    if (access.isActive) {
      this.logger.warn(`Day pass already active: ${accessId}`);
      return; // Idempotent
    }

    // Activate access
    await this.prisma.patientRoomAccess.update({
      where: { id: accessId },
      data: { isActive: true },
    });

    // Audit log
    await this.audit.log({
      userId: access.userId,
      agent: 'system',
      action: AuditAction.DAY_PASS_PURCHASED,
      region: access.user.country,
      metadata: {
        accessId,
        providerPaymentId,
        activated: true,
      },
    });

    this.logger.log(`Day pass activated: ${accessId}`);
  }

  /**
   * Validate access for PATIENT_ONLY room
   * 
   * CRITICAL: Called by RoomsService before allowing room join
   * 
   * Checks:
   * - Has active access record
   * - Access not expired
   * - isActive = true (not revoked by ban)
   */
  async validateAccess(userId: string): Promise<AccessValidation> {
    const now = new Date();

    // First check for ANY active record (including expired)
    const allActiveRecords = await this.prisma.patientRoomAccess.findMany({
      where: {
        userId,
        isActive: true,
      },
      orderBy: [
        { accessType: 'asc' }, // SUBSCRIPTION first
        { endsAt: 'desc' },
      ],
    });

    // If no records at all
    if (allActiveRecords.length === 0) {
      return {
        hasAccess: false,
        reason: 'No active subscription or day pass found',
      };
    }

    // Check first record (subscription priority)
    const access = allActiveRecords[0];

    // Check expiration
    if (now >= access.endsAt) {
      // Mark as inactive (cleanup)
      await this.prisma.patientRoomAccess.update({
        where: { id: access.id },
        data: { isActive: false },
      });

      // Audit log
      await this.audit.log({
        userId,
        agent: 'system',
        action: AuditAction.ACCESS_EXPIRED,
        region: 'US', // Default, user not fetched for performance
        metadata: { accessId: access.id },
      });

      return {
        hasAccess: false,
        reason: 'Access expired',
      };
    }

    return {
      hasAccess: true,
      access: {
        id: access.id,
        accessType: access.accessType,
        startsAt: access.startsAt,
        endsAt: access.endsAt,
        isActive: access.isActive,
      },
    };
  }

  /**
   * Revoke access on ban (connected to Step 3 moderation)
   * 
   * SECURITY:
   * - Immediate termination
   * - No refund issued
   * - Remaining time forfeited
   * 
   * Called by ModerationService when user is banned
   */
  async revokeAccessOnBan(userId: string, banReason: string): Promise<void> {
    const activeAccess = await this.prisma.patientRoomAccess.findMany({
      where: {
        userId,
        isActive: true,
      },
      include: { user: true },
    });

    if (activeAccess.length === 0) {
      this.logger.log(`No active access to revoke for banned user ${userId}`);
      return;
    }

    // Revoke all active access
    await this.prisma.patientRoomAccess.updateMany({
      where: {
        userId,
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    // Audit log for each revoked access
    for (const access of activeAccess) {
      await this.audit.log({
        userId,
        agent: 'system',
        action: AuditAction.ACCESS_REVOKED_BAN,
        region: access.user.country,
        metadata: {
          accessId: access.id,
          accessType: access.accessType,
          banReason,
          remainingDays: calculateRemainingDays(access.endsAt),
          noRefund: true,
        },
      });
    }

    this.logger.log(`Revoked ${activeAccess.length} access record(s) for banned user ${userId}`);
  }

  /**
   * Check and expire old access records (scheduled job)
   * 
   * Should be run periodically (e.g., every hour)
   */
  async checkExpiration(): Promise<number> {
    const now = new Date();

    // Find expired but still marked active
    const expiredAccess = await this.prisma.patientRoomAccess.findMany({
      where: {
        isActive: true,
        endsAt: { lt: now },
      },
      include: { user: true },
    });

    if (expiredAccess.length === 0) {
      return 0;
    }

    // Mark as inactive
    await this.prisma.patientRoomAccess.updateMany({
      where: {
        isActive: true,
        endsAt: { lt: now },
      },
      data: {
        isActive: false,
      },
    });

    // Audit log
    for (const access of expiredAccess) {
      await this.audit.log({
        userId: access.userId,
        agent: 'system',
        action: AuditAction.ACCESS_EXPIRED,
        region: access.user.country,
        metadata: {
          accessId: access.id,
          accessType: access.accessType,
          endsAt: access.endsAt,
        },
      });
    }

    this.logger.log(`Expired ${expiredAccess.length} access record(s)`);
    return expiredAccess.length;
  }

  /**
   * Get user's access status
   */
  async getUserAccessStatus(userId: string): Promise<UserAccessStatus> {
    const access = await this.findActiveAccess(userId);

    if (!access) {
      return {
        userId,
        hasActiveAccess: false,
      };
    }

    // Check if truly active (not expired)
    if (!isAccessValid(access.startsAt, access.endsAt, access.isActive)) {
      return {
        userId,
        hasActiveAccess: false,
      };
    }

    return {
      userId,
      hasActiveAccess: true,
      currentAccess: {
        id: access.id,
        accessType: access.accessType,
        startsAt: access.startsAt,
        endsAt: access.endsAt,
        remainingDays: calculateRemainingDays(access.endsAt),
      },
      expirationDate: access.endsAt,
    };
  }

  // ============================================
  // PRIVATE HELPERS
  // ============================================

  /**
   * Find active access (subscription takes priority over day pass)
   */
  private async findActiveAccess(userId: string) {
    const now = new Date();

    // Find all active, non-expired access
    const allAccess = await this.prisma.patientRoomAccess.findMany({
      where: {
        userId,
        isActive: true,
        endsAt: { gte: now },
      },
      orderBy: [
        { accessType: 'asc' }, // SUBSCRIPTION (0) comes before DAY_PASS (1)
        { endsAt: 'desc' }, // Latest expiration first
      ],
    });

    // Return first (subscription if exists, otherwise day pass)
    return allAccess[0] || null;
  }

  /**
   * Map access record to response
   */
  private mapAccessToResponse(
    access: any,
    price: number,
  ): CreateSubscriptionResponse | CreateDayPassResponse {
    return {
      accessId: access.id,
      accessType: access.accessType,
      price,
      startsAt: access.startsAt,
      endsAt: access.endsAt,
      providerPaymentId: access.paymentId,
    };
  }
}
