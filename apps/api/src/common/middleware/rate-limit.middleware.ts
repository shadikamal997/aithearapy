import { Injectable, NestMiddleware, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

/**
 * Rate Limiting Middleware
 * 
 * Protects against abuse and excessive API usage
 * Separate limits for regular endpoints and AI endpoints
 */
@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private store: RateLimitStore = {};

  // Clean up old entries every 5 minutes
  constructor() {
    setInterval(() => this.cleanup(), 300000);
  }

  use(req: Request, res: Response, next: NextFunction) {
    const identifier = this.getIdentifier(req);
    const isAIEndpoint = this.isAIEndpoint(req.path);

    // Get rate limit config from environment
    const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'); // 15 min
    const maxRequests = isAIEndpoint
      ? parseInt(process.env.RATE_LIMIT_AI_MAX_REQUESTS || '20')
      : parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100');

    const now = Date.now();
    const record = this.store[identifier];

    // Initialize or reset if window expired
    if (!record || now > record.resetTime) {
      this.store[identifier] = {
        count: 1,
        resetTime: now + windowMs,
      };
      this.setHeaders(res, maxRequests, maxRequests - 1, windowMs);
      return next();
    }

    // Increment count
    record.count++;

    // Check if limit exceeded
    if (record.count > maxRequests) {
      const retryAfter = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfter);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: isAIEndpoint
            ? 'Too many AI requests. Please wait before trying again.'
            : 'Too many requests. Please slow down.',
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Set rate limit headers
    this.setHeaders(res, maxRequests, maxRequests - record.count, record.resetTime - now);
    next();
  }

  /**
   * Get unique identifier for rate limiting (IP + user)
   */
  private getIdentifier(req: Request): string {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const userId = (req as any).user?.userId || 'anonymous';
    return `${ip}:${userId}`;
  }

  /**
   * Check if endpoint is AI-related (stricter limits)
   */
  private isAIEndpoint(path: string): boolean {
    return (
      path.includes('/agents/') ||
      path.includes('/ai-draft') ||
      path.includes('/sessions/') && path.includes('/ai-draft')
    );
  }

  /**
   * Set rate limit headers
   */
  private setHeaders(
    res: Response,
    limit: number,
    remaining: number,
    resetMs: number,
  ) {
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, remaining));
    res.setHeader('X-RateLimit-Reset', Math.ceil(Date.now() / 1000 + resetMs / 1000));
  }

  /**
   * Clean up expired entries
   */
  private cleanup() {
    const now = Date.now();
    for (const key in this.store) {
      if (this.store[key].resetTime < now) {
        delete this.store[key];
      }
    }
  }
}
