/**
 * STEP 14: Subscription Controller
 * 
 * Endpoints:
 * - POST /subscriptions/create - Create monthly subscription ($25)
 * - POST /subscriptions/day-pass/create - Create 24h day pass ($3)
 * - POST /subscriptions/webhook - Payment confirmation webhooks
 * - GET /subscriptions/access - Check user's access status
 */

import { Controller, Post, Get, Body, Request, UseGuards, Param } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import type {
  CreateSubscriptionRequest,
  CreateDayPassRequest,
} from './subscription.types';

@Controller('subscriptions')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  /**
   * Create monthly subscription ($25/month)
   * 
   * Requires:
   * - User accepted no-refund policy
   * - User not banned
   * - JWT authentication
   */
  @Post('create')
  // @UseGuards(JwtAuthGuard) // TODO: Add auth guard
  async createSubscription(@Body() request: CreateSubscriptionRequest, @Request() req: any) {
    // TODO: Get userId from JWT token
    const userId = req.user?.id || request.userId;
    return this.subscriptionService.createSubscription(request, userId);
  }

  /**
   * Create 24-hour day pass ($3)
   * 
   * Requires:
   * - User accepted no-refund policy
   * - User not banned
   * - No active subscription
   */
  @Post('day-pass/create')
  // @UseGuards(JwtAuthGuard) // TODO: Add auth guard
  async createDayPass(@Body() request: CreateDayPassRequest, @Request() req: any) {
    // TODO: Get userId from JWT token
    const userId = req.user?.id || request.userId;
    return this.subscriptionService.createDayPass(request, userId);
  }

  /**
   * Webhook: Confirm subscription payment
   * 
   * Called by payment provider (Stripe, PayPal, etc.)
   * No authentication (webhook signature verified in service)
   */
  @Post('webhook/subscription/confirm')
  async confirmSubscription(@Body() body: { accessId: string; providerPaymentId: string }) {
    await this.subscriptionService.confirmSubscriptionPayment(body.accessId, body.providerPaymentId);
    return { success: true };
  }

  /**
   * Webhook: Confirm day pass payment
   */
  @Post('webhook/day-pass/confirm')
  async confirmDayPass(@Body() body: { accessId: string; providerPaymentId: string }) {
    await this.subscriptionService.confirmDayPassPayment(body.accessId, body.providerPaymentId);
    return { success: true };
  }

  /**
   * Get user's current access status
   * 
   * Returns:
   * - hasActiveAccess: boolean
   * - currentAccess: subscription or day pass details
   * - remainingDays: number
   */
  @Get('access/:userId')
  // @UseGuards(JwtAuthGuard) // TODO: Add auth guard
  async getUserAccessStatus(@Param('userId') userId: string) {
    return this.subscriptionService.getUserAccessStatus(userId);
  }

  /**
   * Validate access (called internally by RoomsService)
   * 
   * Can also be exposed as admin endpoint for debugging
   */
  @Get('validate/:userId')
  // @UseGuards(JwtAuthGuard, RolesGuard) // TODO: Add admin guard
  // @Roles('admin')
  async validateAccess(@Param('userId') userId: string) {
    return this.subscriptionService.validateAccess(userId);
  }
}
