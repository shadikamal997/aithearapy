import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { UserRole } from '@therapy-platform/shared';

/**
 * JWT Payload Interface
 */
interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  country: string;
}

/**
 * Extract JWT from cookie or Authorization header
 */
const cookieExtractor = (req: Request): string | null => {
  if (req && req.cookies && req.cookies['token']) {
    return req.cookies['token'];
  }
  return null;
};

/**
 * JWT Strategy - Extracts from HTTP-only cookie OR Bearer token
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET') || 'development-secret-key',
    });
  }

  /**
   * Validates JWT payload and returns user context
   * This gets injected into req.user
   */
  async validate(payload: JwtPayload) {
    if (!payload.sub || !payload.role || !payload.country) {
      throw new UnauthorizedException('Invalid token payload');
    }

    return {
      id: payload.sub,
      role: payload.role,
      country: payload.country,
    };
  }
}
