import { Injectable, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../common/prisma.service';
import { UserRole } from '@therapy-platform/shared';
import { LoginDto } from './dto/login.dto';
import { RegisterTherapistDto, RegisterClientDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';

/**
 * AuthService: Authentication & Authorization
 * - One auth system for all users
 * - Roles drive everything
 * - Backend enforces authority (not frontend)
 * - Therapists always outrank AI
 */
@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /**
   * LOGIN FLOW - Simple & Safe
   * POST /auth/login
   * 
   * CRITICAL: Check account status before issuing token
   */
  async login(loginDto: LoginDto) {
    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
      include: {
        therapist: true,
        client: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // ⚠️ CRITICAL: Check account status BEFORE issuing token
    if (user.accountStatus === 'BANNED') {
      throw new UnauthorizedException({
        message: 'Account has been permanently banned',
        reason: user.banReason || 'Violation of terms of service',
        bannedAt: user.bannedAt,
        error: 'AccountBanned',
      });
    }

    if (user.accountStatus === 'SUSPENDED') {
      throw new UnauthorizedException({
        message: 'Account is temporarily suspended',
        error: 'AccountSuspended',
      });
    }

    // Generate JWT
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      country: user.country,
      accountStatus: user.accountStatus, // Include in JWT for guards
    };

    const accessToken = this.jwtService.sign(payload);

    // Return response
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        country: user.country,
        region: user.region,
        accountStatus: user.accountStatus,
      },
    };
  }

  /**
   * THERAPIST REGISTRATION
   * Request access - Admin approval required
   * Role = therapist (inactive until approved)
   */
  async registerTherapist(dto: RegisterTherapistDto) {
    // Check if email exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new BadRequestException('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // Create user and therapist
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        role: UserRole.THERAPIST,
        country: dto.country,
        region: this.getRegionFromCountry(dto.country),
        language: 'en',
        timezone: 'UTC',
        therapist: {
          create: {
            licenseNumber: dto.licenseNumber,
            licenseCountry: dto.licenseCountry,
            specialization: dto.specialization ? [dto.specialization] : [],
            aiMode: 'assist',
          },
        },
      },
      include: {
        therapist: true,
      },
    });

    return {
      message: 'Registration pending admin approval',
      userId: user.id,
    };
  }

  /**
   * CLIENT REGISTRATION
   * Invite-only - Linked to therapist
   * Cannot self-register publicly (V1)
   */
  async registerClient(dto: RegisterClientDto) {
    // Validate invite code (using token field)
    const invite = await this.prisma.betaInvite.findUnique({
      where: { token: dto.inviteCode },
    });

    if (!invite || invite.role !== 'client' || invite.used) {
      throw new BadRequestException('Invalid or expired invite code');
    }

    // Check if email exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new BadRequestException('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // Create user and client
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        role: UserRole.CLIENT,
        country: dto.country,
        region: this.getRegionFromCountry(dto.country),
        language: 'en',
        timezone: 'UTC',
        client: {
          create: {
            therapistId: invite.invitedBy,
            aiAllowed: true,
          },
        },
      },
      include: {
        client: true,
      },
    });

    // Mark invite as used
    await this.prisma.betaInvite.update({
      where: { id: invite.id },
      data: { 
        used: true,
        usedAt: new Date(),
      },
    });

    // Generate JWT
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      country: user.country,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        country: user.country,
      },
    };
  }

  /**
   * Get user by ID (from JWT payload)
   */
  async getUserById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        region: true,
        country: true,
        language: true,
        timezone: true,
        therapist: true,
        client: true,
      },
    });
  }

  /**
   * Helper: Get region from country code
   */
  private getRegionFromCountry(country: string): string {
    const regionMap: Record<string, string> = {
      US: 'US',
      CA: 'CA',
      GB: 'UK',
      UK: 'UK',
      DE: 'EU',
      FR: 'EU',
      ES: 'EU',
      IT: 'EU',
      AU: 'AU',
      NZ: 'AU',
    };

    return regionMap[country.toUpperCase()] || 'US';
  }
}
