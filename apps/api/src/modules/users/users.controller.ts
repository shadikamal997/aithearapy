import { 
  Controller, 
  Post, 
  Body, 
  Param, 
  UseGuards, 
  Get,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { BanService } from './ban.service';
import { JwtAuthGuard, AccountStatusGuard } from '../auth/guards';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '@prisma/client';

/**
 * Users Controller - ADMIN ONLY
 * 
 * Endpoints for managing user accounts:
 * - Ban users
 * - Suspend users
 * - Lift suspensions
 * - Lift bans (rare, logged)
 * - Check account status
 */
@Controller('users')
@UseGuards(JwtAuthGuard, AccountStatusGuard, RolesGuard)
export class UsersController {
  constructor(private banService: BanService) {}

  /**
   * Ban a user permanently
   * 
   * POST /users/:id/ban
   * 
   * Admin only
   */
  @Post(':id/ban')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async banUser(
    @Param('id') userId: string,
    @Body() body: { reason: string; bannedBy: string },
  ) {
    const user = await this.banService.banUser(
      userId,
      body.reason,
      body.bannedBy,
    );

    return {
      message: 'User has been permanently banned',
      user: {
        id: user.id,
        email: user.email,
        accountStatus: user.accountStatus,
        banReason: user.banReason,
        bannedAt: user.bannedAt,
      },
    };
  }

  /**
   * Suspend a user temporarily
   * 
   * POST /users/:id/suspend
   * 
   * Admin only
   */
  @Post(':id/suspend')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async suspendUser(
    @Param('id') userId: string,
    @Body() body: { reason?: string },
  ) {
    const user = await this.banService.suspendUser(userId, body.reason);

    return {
      message: 'User has been suspended',
      user: {
        id: user.id,
        email: user.email,
        accountStatus: user.accountStatus,
        banReason: user.banReason,
      },
    };
  }

  /**
   * Lift a suspension
   * 
   * POST /users/:id/lift-suspension
   * 
   * Admin only
   */
  @Post(':id/lift-suspension')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async liftSuspension(
    @Param('id') userId: string,
    @Body() body: { liftedBy: string },
  ) {
    const user = await this.banService.liftSuspension(userId, body.liftedBy);

    return {
      message: 'Suspension has been lifted',
      user: {
        id: user.id,
        email: user.email,
        accountStatus: user.accountStatus,
      },
    };
  }

  /**
   * Lift a ban (rare, heavily logged)
   * 
   * POST /users/:id/lift-ban
   * 
   * Admin only - requires justification
   */
  @Post(':id/lift-ban')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.OK)
  async liftBan(
    @Param('id') userId: string,
    @Body() body: { liftedBy: string; justification: string },
  ) {
    const user = await this.banService.liftBan(
      userId,
      body.liftedBy,
      body.justification,
    );

    return {
      message: 'Ban has been lifted',
      user: {
        id: user.id,
        email: user.email,
        accountStatus: user.accountStatus,
      },
    };
  }

  /**
   * Get user account status
   * 
   * GET /users/:id/status
   * 
   * Admin only
   */
  @Get(':id/status')
  @Roles(UserRole.admin)
  async getAccountStatus(@Param('id') userId: string) {
    return this.banService.getAccountStatus(userId);
  }
}
