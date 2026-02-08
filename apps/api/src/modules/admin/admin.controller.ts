/**
 * STEP 18: Admin Dashboard Controller
 * 
 * AUTHORIZATION:
 * - All endpoints require ADMIN role
 * - RolesGuard + AccountStatusGuard protect all routes
 * - IP address captured for audit trail
 * 
 * ENDPOINTS:
 * 1. Therapist Verification (approve/reject/suspend)
 * 2. Abuse Moderation (confirm/dismiss)
 * 3. User Enforcement (suspend/ban/reactivate)
 * 4. Review Moderation (approve/reject)
 * 5. Room Management (deactivate/reactivate)
 * 6. Topic & Language Control
 * 7. Admin Analytics & Logs
 */

import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AccountStatusGuard } from '../auth/guards/account-status.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard, AccountStatusGuard)
@Roles('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ============================================
  // 1. THERAPIST VERIFICATION
  // ============================================

  @Get('therapists/pending')
  async getPendingTherapists() {
    return this.adminService.getPendingTherapists();
  }

  @Post('therapists/:id/approve')
  async approveTherapist(
    @Param('id') therapistProfileId: string,
    @Request() req: any,
    @Body('reason') reason?: string,
  ) {
    return this.adminService.approveTherapist(therapistProfileId, req.user.userId, reason);
  }

  @Post('therapists/:id/reject')
  async rejectTherapist(
    @Param('id') therapistProfileId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.rejectTherapist(therapistProfileId, req.user.userId, reason);
  }

  @Post('therapists/:id/suspend')
  async suspendTherapist(
    @Param('id') therapistProfileId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.suspendTherapist(therapistProfileId, req.user.userId, reason);
  }

  // ============================================
  // 2. ABUSE MODERATION
  // ============================================

  @Get('abuse/pending')
  async getPendingAbuseReports() {
    return this.adminService.getPendingAbuseReports();
  }

  @Post('abuse/:id/confirm')
  async confirmAbuseReport(
    @Param('id') reportId: string,
    @Request() req: any,
    @Body('addStrike') addStrike: boolean,
    @Body('reason') reason?: string,
  ) {
    return this.adminService.confirmAbuseReport(reportId, req.user.userId, addStrike, reason);
  }

  @Post('abuse/:id/dismiss')
  async dismissAbuseReport(
    @Param('id') reportId: string,
    @Request() req: any,
    @Body('reason') reason?: string,
  ) {
    return this.adminService.dismissAbuseReport(reportId, req.user.userId, reason);
  }

  // ============================================
  // 3. USER ENFORCEMENT
  // ============================================

  @Post('users/:id/suspend')
  async suspendUser(
    @Param('id') userId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.suspendUser(userId, req.user.userId, reason);
  }

  @Post('users/:id/ban')
  async banUser(
    @Param('id') userId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.banUser(userId, req.user.userId, reason);
  }

  @Post('users/:id/reactivate')
  async reactivateUser(
    @Param('id') userId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.reactivateUser(userId, req.user.userId, reason);
  }

  // ============================================
  // 4. REVIEW MODERATION
  // ============================================

  @Get('reviews/pending')
  async getPendingReviews() {
    return this.adminService.getPendingReviews();
  }

  @Post('reviews/:id/approve')
  async approveReview(
    @Param('id') reviewId: string,
    @Request() req: any,
  ) {
    return this.adminService.approveReview(reviewId, req.user.userId);
  }

  @Post('reviews/:id/reject')
  async rejectReview(
    @Param('id') reviewId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.rejectReview(reviewId, req.user.userId, reason);
  }

  // ============================================
  // 5. ROOM MANAGEMENT
  // ============================================

  @Post('rooms/:id/deactivate')
  async deactivateRoom(
    @Param('id') roomId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.deactivateRoom(roomId, req.user.userId, reason);
  }

  @Post('rooms/:id/reactivate')
  async reactivateRoom(
    @Param('id') roomId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    return this.adminService.reactivateRoom(roomId, req.user.userId, reason);
  }

  // ============================================
  // 6. TOPIC & LANGUAGE CONTROL
  // ============================================

  @Post('topics')
  async createTopic(
    @Body('name') name: string,
    @Body('categoryId') categoryId: string,
    @Request() req: any,
  ) {
    return this.adminService.createTopic(name, categoryId, req.user.userId);
  }

  @Patch('topics/:id/activate')
  async activateTopic(
    @Param('id') topicId: string,
    @Request() req: any,
  ) {
    return this.adminService.activateTopic(topicId, req.user.userId);
  }

  @Patch('topics/:id/deactivate')
  async deactivateTopic(
    @Param('id') topicId: string,
    @Request() req: any,
  ) {
    return this.adminService.deactivateTopic(topicId, req.user.userId);
  }

  @Post('languages')
  async createLanguage(
    @Body('code') code: string,
    @Body('name') name: string,
    @Body('nativeName') nativeName: string,
    @Request() req: any,
  ) {
    return this.adminService.createLanguage(code, name, nativeName, req.user.userId);
  }

  @Patch('languages/:code/activate')
  async activateLanguage(
    @Param('code') code: string,
    @Request() req: any,
  ) {
    return this.adminService.activateLanguage(code, req.user.userId);
  }

  @Patch('languages/:code/deactivate')
  async deactivateLanguage(
    @Param('code') code: string,
    @Request() req: any,
  ) {
    return this.adminService.deactivateLanguage(code, req.user.userId);
  }

  // ============================================
  // 7. ADMIN ANALYTICS & LOGS
  // ============================================

  @Get('stats')
  async getAdminStats() {
    return this.adminService.getAdminStats();
  }

  @Get('logs')
  async getAdminLogs(
    @Query('adminId') adminId?: string,
    @Query('actionType') actionType?: string,
    @Query('targetType') targetType?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getAdminLogs({
      adminId,
      actionType,
      targetType,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }
}
