import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@therapy-platform/shared';

export const ROLES_KEY = 'roles';

/**
 * Roles Decorator
 * 
 * Mark routes with required roles
 * Usage: @Roles(UserRole.ADMIN, UserRole.THERAPIST)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
