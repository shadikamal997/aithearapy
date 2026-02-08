import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AccountStatus } from '@prisma/client';

/**
 * Ban Service - AUDITABLE ENFORCEMENT
 * 
 * Purpose:
 * - Ban users permanently (with reason & timestamp)
 * - Suspend users temporarily
 * - Lift suspensions (admin only)
 * - Lift bans (admin only, manual, logged)
 * 
 * Rules:
 * - Every ban requires a reason
 * - Every ban is timestamped
 * - Bans are permanent by default
 * - No automatic unbans
 * - All actions are auditable
 */
@Injectable()
export class BanService {
  constructor(private prisma: PrismaService) {}

  /**
   * Ban a user permanently
   * 
   * @param userId - User to ban
   * @param reason - Why they were banned (REQUIRED)
   * @param bannedBy - Admin who banned them (for audit)
   * @returns Updated user
   */
  async banUser(userId: string, reason: string, bannedBy?: string) {
    if (!reason || reason.trim().length === 0) {
      throw new Error('Ban reason is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Update user to BANNED status
    const bannedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.BANNED,
        banReason: reason,
        bannedAt: new Date(),
      },
    });

    // Log to audit trail
    await this.prisma.aiActivityLog.create({
      data: {
        userId: userId,
        agent: 'system',
        action: 'USER_BANNED',
        region: user.region,
        metadata: {
          reason,
          bannedBy,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return bannedUser;
  }

  /**
   * Suspend a user temporarily
   * 
   * @param userId - User to suspend
   * @param reason - Why they were suspended
   * @returns Updated user
   */
  async suspendUser(userId: string, reason?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const suspendedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.SUSPENDED,
        banReason: reason || 'Account temporarily suspended',
      },
    });

    // Log to audit trail
    await this.prisma.aiActivityLog.create({
      data: {
        userId: userId,
        agent: 'system',
        action: 'USER_SUSPENDED',
        region: user.region,
        metadata: {
          reason: reason || 'Temporary suspension',
          timestamp: new Date().toISOString(),
        },
      },
    });

    return suspendedUser;
  }

  /**
   * Lift a suspension (admin only)
   * 
   * @param userId - User to reactivate
   * @param liftedBy - Admin who lifted the suspension
   * @returns Updated user
   */
  async liftSuspension(userId: string, liftedBy: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.accountStatus !== AccountStatus.SUSPENDED) {
      throw new Error('User is not suspended');
    }

    const reactivatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.ACTIVE,
        banReason: null,
      },
    });

    // Log to audit trail
    await this.prisma.aiActivityLog.create({
      data: {
        userId: userId,
        agent: 'admin',
        action: 'SUSPENSION_LIFTED',
        region: user.region,
        metadata: {
          liftedBy,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return reactivatedUser;
  }

  /**
   * Lift a ban (admin only, manual, heavily logged)
   * 
   * This should be RARE and require explicit approval.
   * 
   * @param userId - User to unban
   * @param liftedBy - Admin who lifted the ban
   * @param justification - Why the ban is being lifted (REQUIRED)
   * @returns Updated user
   */
  async liftBan(userId: string, liftedBy: string, justification: string) {
    if (!justification || justification.trim().length === 0) {
      throw new Error('Justification for lifting ban is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.accountStatus !== AccountStatus.BANNED) {
      throw new Error('User is not banned');
    }

    const unbannedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: AccountStatus.ACTIVE,
        // Keep banReason and bannedAt for audit trail (don't erase history)
      },
    });

    // Log to audit trail (critical for compliance)
    await this.prisma.aiActivityLog.create({
      data: {
        userId: userId,
        agent: 'admin',
        action: 'BAN_LIFTED',
        region: user.region,
        metadata: {
          liftedBy,
          justification,
          originalBanReason: user.banReason,
          originalBanDate: user.bannedAt,
          timestamp: new Date().toISOString(),
        },
      },
    });

    return unbannedUser;
  }

  /**
   * Check if a user is banned
   * 
   * @param userId - User to check
   * @returns True if banned, false otherwise
   */
  async isBanned(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { accountStatus: true },
    });

    return user?.accountStatus === AccountStatus.BANNED;
  }

  /**
   * Check if a user is suspended
   * 
   * @param userId - User to check
   * @returns True if suspended, false otherwise
   */
  async isSuspended(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { accountStatus: true },
    });

    return user?.accountStatus === AccountStatus.SUSPENDED;
  }

  /**
   * Get user account status with ban details
   * 
   * @param userId - User to check
   * @returns Account status details
   */
  async getAccountStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        accountStatus: true,
        banReason: true,
        bannedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
}
