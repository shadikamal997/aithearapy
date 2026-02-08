import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

/**
 * Roles Decorator
 * 
 * Usage: @Roles(UserRole.THERAPIST, UserRole.ADMIN)
 * 
 * Restricts endpoint access to specific roles.
 * Used with RolesGuard.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata('roles', roles);
