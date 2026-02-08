import { Controller, Post, Get, Body, Param, UseGuards, Request, HttpCode, HttpStatus, Headers } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import type { CreatePaymentRequest, ConfirmPaymentRequest } from './payment.types';
import { UserRole } from '@prisma/client';

/**
 * STEP 13: Payment Controller
 * 
 * Endpoints:
 * - POST /payments/create: Create payment for session
 * - POST /payments/webhook: Confirm payment (from provider)
 * - GET /payments/earnings/:therapistId: Get therapist earnings
 */
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  /**
   * Create payment for session
   * 
   * Patient initiates payment after booking
   */
  @Post('create')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async createPayment(@Body() request: CreatePaymentRequest, @Request() req: any) {
    return this.paymentService.createPayment(request, req.user.userId);
  }

  /**
   * Webhook: Confirm payment
   * 
   * SECURITY: In production, verify webhook signature
   * Called by payment provider (Stripe, PayPal, etc.)
   */
  @Post('webhook/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmPayment(
    @Body() request: ConfirmPaymentRequest,
    @Headers('x-webhook-signature') signature?: string,
  ) {
    await this.paymentService.confirmPayment(request, signature);
    return { success: true };
  }

  /**
   * Webhook: Payment failed
   */
  @Post('webhook/failed')
  @HttpCode(HttpStatus.OK)
  async failPayment(@Body() body: { paymentId: string; reason: string }) {
    await this.paymentService.failPayment(body.paymentId, body.reason);
    return { success: true };
  }

  /**
   * Get therapist earnings
   * 
   * Therapist can view their own earnings
   */
  @Get('earnings/:therapistId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.therapist, UserRole.admin)
  async getEarnings(@Param('therapistId') therapistId: string, @Request() req: any) {
    // Therapist can only view own earnings
    if (req.user.role === UserRole.therapist && req.user.therapistId !== therapistId) {
      throw new Error('You can only view your own earnings');
    }

    return this.paymentService.getTherapistEarnings(therapistId);
  }
}
