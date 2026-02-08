/**
 * Example: Protecting Routes with Roles
 * 
 * This file demonstrates how to use the authentication system
 * to enforce role-based access control.
 */

import { Controller, Get, Post, UseGuards, Body } from '@nestjs/common';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../modules/auth/guards/roles.guard';
import { Roles } from '../modules/auth/decorators/roles.decorator';
import { CurrentUser } from '../modules/auth/decorators/current-user.decorator';
import { UserRole } from '@therapy-platform/shared';
import type { CurrentUser as CurrentUserType } from '../modules/auth/decorators/current-user.decorator';

/**
 * AUTHORITY RULES (VERY IMPORTANT)
 * 
 * Hard rules enforced in services:
 * 
 * Action                   | Allowed
 * -------------------------|----------------------------------
 * Create AI draft          | Therapist only
 * Approve AI draft         | Therapist only
 * Disable AI for client    | Therapist
 * Enable AI globally       | Admin
 * View audit logs          | Therapist (own), Admin (all)
 * 
 * AI has no authority. Ever.
 */

@Controller('examples')
export class ExampleAuthController {
  /**
   * THERAPIST-ONLY ENDPOINT
   * Only therapists can create AI drafts
   */
  @Post('sessions/:id/ai-draft')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.THERAPIST)
  async createAiDraft(
    @CurrentUser() user: CurrentUserType,
    @Body() data: any,
  ) {
    // user.role is guaranteed to be 'therapist'
    // Backend enforces authority (not frontend)
    return {
      message: 'AI draft created',
      createdBy: user.id,
      role: user.role,
    };
  }

  /**
   * CLIENT-ONLY ENDPOINT
   * Only clients can log their mood
   */
  @Post('mood-logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLIENT)
  async logMood(
    @CurrentUser() user: CurrentUserType,
    @Body() data: any,
  ) {
    // user.role is guaranteed to be 'client'
    return {
      message: 'Mood logged',
      clientId: user.id,
    };
  }

  /**
   * ADMIN-ONLY ENDPOINT
   * Only admins can view all audit logs
   */
  @Get('audit/ai-activity')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getAuditLogs(@CurrentUser() user: CurrentUserType) {
    // user.role is guaranteed to be 'admin'
    return {
      message: 'Admin audit access',
      adminId: user.id,
    };
  }

  /**
   * THERAPIST OR ADMIN ENDPOINT
   * Multiple roles allowed
   */
  @Get('advanced-features')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.THERAPIST, UserRole.ADMIN)
  async getAdvancedFeatures(@CurrentUser() user: CurrentUserType) {
    // user.role is guaranteed to be 'therapist' OR 'admin'
    return {
      message: 'Advanced features',
      userId: user.id,
      role: user.role,
    };
  }

  /**
   * AUTHENTICATED ENDPOINT (ANY ROLE)
   * Just needs valid JWT
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@CurrentUser() user: CurrentUserType) {
    // Any authenticated user can access
    // user contains: { id, role, country }
    return {
      id: user.id,
      role: user.role,
      country: user.country,
    };
  }

  /**
   * PUBLIC ENDPOINT
   * No authentication required
   */
  @Get('public-info')
  async getPublicInfo() {
    // Anyone can access this
    return {
      message: 'This is public information',
    };
  }
}
