// ✅ COMPLIANCE RATE LIMITING
import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import Redis from 'ioredis';

@Injectable()
export class GdprCompliantThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Request): Promise<string> {
    // Use IP + User ID for more accurate tracking
    const identifier = (req as any).user?.id || (req as any).ip || 'anonymous';
    return identifier;
  }

  protected async getLimit(context: ExecutionContext): Promise<number> {
    const req = context.switchToHttp().getRequest();

    // Different limits based on endpoint sensitivity
    if (req.url.includes('/auth/login')) {
      return 5; // 5 login attempts per window
    } else if (req.url.includes('/data/export')) {
      return 1; // 1 data export per day
    } else if (req.url.includes('/admin/')) {
      return 100; // 100 admin requests per window
    }

    return 60; // Default 60 requests per window
  }

  protected async getTtl(context: ExecutionContext): Promise<number> {
    const req = context.switchToHttp().getRequest();

    // Different time windows based on endpoint
    if (req.url.includes('/auth/login')) {
      return 15 * 60; // 15 minutes for login attempts
    } else if (req.url.includes('/data/export')) {
      return 24 * 60 * 60; // 24 hours for data exports
    }

    return 60; // Default 1 minute window
  }
}

// Throttler Configuration
export const throttlerConfig = {
  throttlers: [
    {
      ttl: 60 * 1000, // 1 minute
      limit: 60, // 60 requests per minute
    },
    {
      ttl: 60 * 60 * 1000, // 1 hour
      limit: 1000, // 1000 requests per hour
    }
  ],
  storage: new (require('@nestjs/throttler').ThrottlerStorageService)(new Redis(process.env.REDIS_URL || 'redis://localhost:6379')),
};