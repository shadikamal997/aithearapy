import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AccountStatus } from '@prisma/client';

/**
 * Account Status Guard - GLOBAL ENFORCEMENT
 * 
 * This guard is NON-BYPASSABLE.
 * 
 * Rules:
 * - BANNED users cannot access ANY endpoint
 * - SUSPENDED users cannot access ANY endpoint
 * - Only ACTIVE users can proceed
 * 
 * Applied globally or at controller level.
 * 
 * Critical: This runs BEFORE role checks.
 */
@Injectable()
export class AccountStatusGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const path = request.url;
    const user = request.user;

    // Allow health checks without authentication
    if (path === '/health') {
      return true;
    }

    // If no user attached, fail (auth guard should run first)
    if (!user) {
      return false;
    }

    // BANNED - Terminal state
    if (user.accountStatus === AccountStatus.BANNED) {
      throw new ForbiddenException({
        statusCode: 403,
        message: 'Account has been permanently banned',
        reason: user.banReason || 'Violation of terms of service',
        bannedAt: user.bannedAt,
        error: 'AccountBanned',
      });
    }

    // SUSPENDED - Temporary restriction
    if (user.accountStatus === AccountStatus.SUSPENDED) {
      throw new ForbiddenException({
        statusCode: 403,
        message: 'Account is temporarily suspended',
        error: 'AccountSuspended',
      });
    }

    // ACTIVE - Allow through
    return true;
  }
}
