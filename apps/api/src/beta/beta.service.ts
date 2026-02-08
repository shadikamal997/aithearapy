import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import * as crypto from 'crypto';

export interface BetaInvite {
  id: string;
  email: string;
  role: 'therapist' | 'client';
  invitedBy: string;
  token: string;
  expiresAt: Date;
  used: boolean;
  createdAt: Date;
}

/**
 * Beta Invite Service
 * 
 * Manages invite-only beta access:
 * - Therapists can be invited by admins
 * - Clients can only be invited by their therapists
 * - No public signup during beta
 */
@Injectable()
export class BetaService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if beta mode is active
   */
  isBetaModeActive(): boolean {
    return process.env.BETA_MODE === 'true';
  }

  /**
   * Create invite for therapist (admin only)
   */
  async createTherapistInvite(
    email: string,
    invitedBy: string,
  ): Promise<{ token: string; expiresAt: Date }> {
    const existing = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      throw new BadRequestException('User already exists with this email');
    }

    const existingInvite = await this.prisma.betaInvite.findFirst({
      where: {
        email,
        used: false,
        expiresAt: { gte: new Date() },
      },
    });

    if (existingInvite) {
      throw new BadRequestException('Pending invite already exists for this email');
    }

    const token = this.generateToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.prisma.betaInvite.create({
      data: {
        email,
        role: 'therapist',
        token,
        invitedBy,
        expiresAt,
      },
    });
    
    return { token, expiresAt };
  }

  /**
   * Create invite for client (therapist only)
   */
  async createClientInvite(
    email: string,
    therapistId: string,
  ): Promise<{ token: string; expiresAt: Date }> {
    const therapist = await this.prisma.therapist.findUnique({
      where: { id: therapistId },
    });

    if (!therapist) {
      throw new BadRequestException('Therapist not found');
    }

    const existing = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      throw new BadRequestException('User already exists with this email');
    }

    const existingInvite = await this.prisma.betaInvite.findFirst({
      where: {
        email,
        used: false,
        expiresAt: { gte: new Date() },
      },
    });

    if (existingInvite) {
      throw new BadRequestException('Pending invite already exists for this email');
    }

    const token = this.generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    await this.prisma.betaInvite.create({
      data: {
        email,
        role: 'client',
        token,
        invitedBy: therapistId,
        expiresAt,
      },
    });
    
    return { token, expiresAt };
  }

  /**
   * Validate invite token
   */
  async validateInviteToken(
    token: string,
  ): Promise<{ valid: boolean; email?: string; role?: string; invitedBy?: string }> {
    if (!token || token.length !== 64) {
      return { valid: false };
    }

    const invite = await this.prisma.betaInvite.findUnique({
      where: { token },
    });

    if (!invite) {
      return { valid: false };
    }

    if (invite.expiresAt < new Date()) {
      return { valid: false };
    }

    if (invite.used) {
      return { valid: false };
    }

    return {
      valid: true,
      email: invite.email,
      role: invite.role,
      invitedBy: invite.invitedBy,
    };
  }

  /**
   * Mark invite as used
   */
  async markInviteUsed(token: string): Promise<void> {
    await this.prisma.betaInvite.update({
      where: { token },
      data: {
        used: true,
        usedAt: new Date(),
      },
    });
  }

  /**
   * Get pending invites for a user
   */
  async getPendingInvites(userId: string): Promise<any[]> {
    const invites = await this.prisma.betaInvite.findMany({
      where: {
        invitedBy: userId,
        used: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invites.map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    }));
  }

  /**
   * Revoke invite
   */
  async revokeInvite(inviteId: string, userId: string): Promise<void> {
    const invite = await this.prisma.betaInvite.findFirst({
      where: {
        id: inviteId,
        invitedBy: userId,
      },
    });

    if (!invite) {
      throw new BadRequestException('Invite not found or unauthorized');
    }

    await this.prisma.betaInvite.update({
      where: { id: inviteId },
      data: { used: true, usedAt: new Date() },
    });
  }

  /**
   * Generate secure random token
   */
  private generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Get beta statistics
   */
  async getBetaStats(): Promise<{
    totalTherapists: number;
    pendingTherapistInvites: number;
    totalClients: number;
    pendingClientInvites: number;
  }> {
    const totalTherapists = await this.prisma.therapist.count();
    const totalClients = await this.prisma.client.count();

    const pendingTherapistInvites = await this.prisma.betaInvite.count({
      where: {
        role: 'therapist',
        used: false,
        expiresAt: { gte: new Date() },
      },
    });

    const pendingClientInvites = await this.prisma.betaInvite.count({
      where: {
        role: 'client',
        used: false,
        expiresAt: { gte: new Date() },
      },
    });

    return {
      totalTherapists,
      pendingTherapistInvites,
      totalClients,
      pendingClientInvites,
    };
  }

  /**
   * Check if user can register (beta mode check)
   */
  canRegister(hasInviteToken: boolean): boolean {
    if (!this.isBetaModeActive()) {
      return true;
    }

    return hasInviteToken;
  }
}
