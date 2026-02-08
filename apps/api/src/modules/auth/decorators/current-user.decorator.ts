import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from '@therapy-platform/shared';

/**
 * User Context Interface
 * What gets injected into req.user
 */
export interface CurrentUser {
  id: string;
  role: UserRole;
  country: string;
}

/**
 * Current User Decorator
 * Extracts user from request
 * Usage: @CurrentUser() user: CurrentUser
 */
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): CurrentUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);

/**
 * User Context Helper
 * Avoid mistakes when accessing user
 */
export function getUser(req: any): CurrentUser {
  return req.user as CurrentUser;
}
