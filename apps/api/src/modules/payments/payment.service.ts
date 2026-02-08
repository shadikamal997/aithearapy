import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { PaymentStatus, BookingStatus, SessionType } from '@prisma/client';
import {
  CreatePaymentRequest,
  CreatePaymentResponse,
  ConfirmPaymentRequest,
  TherapistEarnings,
  PaymentValidation,
  calculateCommission,
  PLATFORM_COMMISSION_RATE,
} from './payment.types';

/**
 * STEP 13: Payment Service
 * 
 * CRITICAL PRINCIPLES:
 * - 10% platform commission (fixed, server-enforced)
 * - Payment required before session confirmation
 * - Prices fetched from therapist profile (never trust client)
 * - Idempotency keys prevent double payments
 * - No payment = no RTC token
 * - Webhook verification required
 */
@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly COMMISSION_RATE = PLATFORM_COMMISSION_RATE;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  /**
   * Create payment for session
   * 
   * SECURITY:
   * - Fetch price from therapist profile (not client input)
   * - Calculate commission server-side
   * - Check idempotency key
   * - Validate session exists and not already paid
   */
  async createPayment(
    request: CreatePaymentRequest,
    userId: string,
  ): Promise<CreatePaymentResponse> {
    const { sessionId, patientId, idempotencyKey } = request;

    // Check idempotency (prevent double payment)
    if (idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        this.logger.warn(`Duplicate payment attempt: ${idempotencyKey}`);
        return this.mapPaymentToResponse(existing);
      }
    }

    // Fetch session with therapist profile
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        therapist: { include: { profile: true } },
        client: { include: { user: true } },
      },
    });

    if (!session) throw new NotFoundException('Session not found');

    // Validate patient owns this session
    if (session.clientId !== patientId) {
      throw new ForbiddenException('You are not the patient for this session');
    }

    // Validate user owns this client record
    if (session.client.userId !== userId) {
      throw new ForbiddenException('You can only pay for your own sessions');
    }

    // Check if already paid
    const existingPayment = await this.prisma.payment.findFirst({
      where: {
        sessionId,
        patientId,
        status: { in: [PaymentStatus.COMPLETED, PaymentStatus.PENDING] },
      },
    });

    if (existingPayment) {
      throw new ConflictException('Payment already exists for this session');
    }

    // Fetch price from therapist profile (NEVER trust client)
    const therapistProfile = session.therapist.profile;
    if (!therapistProfile) {
      throw new BadRequestException('Therapist profile not found');
    }

    const sessionPrice =
      session.sessionType === SessionType.private
        ? therapistProfile.privateSessionPrice
        : therapistProfile.groupSessionPrice;

    if (!sessionPrice || sessionPrice.toNumber() <= 0) {
      throw new BadRequestException('Therapist has not set pricing for this session type');
    }

    const amountTotal = sessionPrice.toNumber();

    // Calculate commission (server-side only!)
    const { platformFee, therapistAmount } = calculateCommission(amountTotal);

    // Create payment record
    const payment = await this.prisma.payment.create({
      data: {
        sessionId,
        patientId,
        therapistId: session.therapistId,
        amountTotal,
        platformFee,
        therapistAmount,
        status: PaymentStatus.PENDING,
        idempotencyKey,
        // Mock provider (would be Stripe, PayPal, etc.)
        providerName: 'MOCK_PROVIDER',
      },
    });

    // Audit log
    await this.audit.log({
      userId: userId, // Use the actual user ID, not client ID
      agent: 'user',
      action: AuditAction.PAYMENT_CREATED,
      region: session.client.user.country || 'US',
      metadata: {
        paymentId: payment.id,
        sessionId,
        amountTotal,
        platformFee,
        therapistAmount,
      },
    });

    await this.audit.log({
      userId: userId, // Use the actual user ID, not client ID
      agent: 'system',
      action: AuditAction.COMMISSION_CALCULATED,
      region: session.client.user.country || 'US',
      metadata: {
        paymentId: payment.id,
        amountTotal,
        platformFee,
        therapistAmount,
        commissionRate: this.COMMISSION_RATE,
      },
    });

    this.logger.log(`Payment created: ${payment.id} for session ${sessionId} - Total: $${amountTotal}, Platform: $${platformFee}, Therapist: $${therapistAmount}`);

    // MOCK: In production, call payment provider (Stripe, etc.)
    const providerPaymentId = `mock_pi_${Date.now()}`;
    const checkoutUrl = `https://mock-payment.com/checkout/${providerPaymentId}`;

    // Update with provider ID
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { providerPaymentId },
    });

    return {
      paymentId: payment.id,
      amountTotal,
      platformFee,
      therapistAmount,
      status: payment.status,
      providerPaymentId,
      checkoutUrl,
    };
  }

  /**
   * Confirm payment (webhook handler)
   * 
   * SECURITY:
   * - Verify webhook signature (not implemented in mock)
   * - Update payment status
   * - Confirm session booking
   * - Only after this can RTC token be generated
   */
  async confirmPayment(request: ConfirmPaymentRequest, webhookSignature?: string): Promise<void> {
    const { paymentId, providerPaymentId, providerName } = request;

    // SECURITY: In production, verify webhook signature
    // if (!this.verifyWebhookSignature(webhookSignature)) {
    //   throw new ForbiddenException('Invalid webhook signature');
    // }

    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { session: { include: { client: { include: { user: true } } } } },
    });

    if (!payment) throw new NotFoundException('Payment not found');

    if (payment.status === PaymentStatus.COMPLETED) {
      this.logger.warn(`Payment already completed: ${paymentId}`);
      return; // Idempotent
    }

    if (payment.status === PaymentStatus.REFUNDED) {
      throw new BadRequestException('Cannot confirm refunded payment');
    }

    // Update payment
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatus.COMPLETED,
        completedAt: new Date(),
        providerPaymentId,
        providerName,
      },
    });

    // CRITICAL: Confirm session booking
    await this.prisma.session.update({
      where: { id: payment.sessionId },
      data: { bookingStatus: BookingStatus.CONFIRMED },
    });

    // Audit log
    await this.audit.log({
      userId: payment.session.client.userId,
      agent: 'system',
      action: AuditAction.PAYMENT_COMPLETED,
      region: payment.session.client.user.country || 'US',
      metadata: {
        paymentId,
        sessionId: payment.sessionId,
        providerPaymentId,
        amountTotal: payment.amountTotal.toNumber(),
      },
    });

    this.logger.log(`Payment confirmed: ${paymentId} - Session ${payment.sessionId} now CONFIRMED`);
  }

  /**
   * Fail payment (webhook handler)
   */
  async failPayment(paymentId: string, reason: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { session: { include: { client: { include: { user: true } } } } },
    });

    if (!payment) throw new NotFoundException('Payment not found');

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatus.FAILED,
        failedAt: new Date(),
        failureReason: reason,
      },
    });

    // Audit log
    await this.audit.log({
      userId: payment.session.client.userId,
      agent: 'system',
      action: AuditAction.PAYMENT_FAILED,
      region: payment.session.client.user.country || 'US',
      metadata: { paymentId, reason },
    });

    this.logger.warn(`Payment failed: ${paymentId} - ${reason}`);
  }

  /**
   * Refund payment (admin only)
   */
  async refundPayment(paymentId: string, reason: string, adminUserId: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { session: { include: { client: { include: { user: true } } } } },
    });

    if (!payment) throw new NotFoundException('Payment not found');

    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new BadRequestException('Can only refund completed payments');
    }

    // MOCK: In production, call payment provider refund API

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatus.REFUNDED,
        refundedAt: new Date(),
        refundReason: reason,
      },
    });

    // Update session booking status
    await this.prisma.session.update({
      where: { id: payment.sessionId },
      data: { bookingStatus: BookingStatus.CANCELLED },
    });

    // Audit log
    await this.audit.log({
      userId: adminUserId,
      agent: 'admin',
      action: AuditAction.PAYMENT_REFUNDED,
      region: payment.session.client.user.country || 'US',
      metadata: { paymentId, reason, refundedBy: adminUserId },
    });

    this.logger.log(`Payment refunded: ${paymentId} by admin ${adminUserId}`);
  }

  /**
   * Validate payment for session access
   * 
   * CRITICAL: Used by RTC service before generating token
   */
  async validatePaymentForAccess(sessionId: string, userId: string): Promise<PaymentValidation> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        payments: { where: { status: PaymentStatus.COMPLETED } },
        client: true,
        therapist: { include: { user: true } },
      },
    });

    if (!session) {
      return { isValid: false, reason: 'Session not found' };
    }

    // Check if user is therapist (always allowed after session exists)
    if (session.therapist.userId === userId) {
      // Therapist can join even if payment pending (they're hosting)
      return { isValid: true };
    }

    // Check if user is patient
    if (session.client.userId !== userId) {
      return { isValid: false, reason: 'You are not participant in this session' };
    }

    // Check booking status
    if (session.bookingStatus !== BookingStatus.CONFIRMED) {
      return {
        isValid: false,
        reason: 'Payment required before joining session',
        payment: null,
      };
    }

    // Check completed payment exists
    const completedPayment = session.payments.find((p) => p.patientId === session.clientId);
    if (!completedPayment) {
      return {
        isValid: false,
        reason: 'No completed payment found for this session',
      };
    }

    return { isValid: true, payment: completedPayment };
  }

  /**
   * Get therapist earnings
   */
  async getTherapistEarnings(therapistId: string): Promise<TherapistEarnings> {
    const completedPayments = await this.prisma.payment.findMany({
      where: {
        therapistId,
        status: PaymentStatus.COMPLETED,
      },
      orderBy: { completedAt: 'desc' },
    });

    const pendingPayments = await this.prisma.payment.findMany({
      where: {
        therapistId,
        status: PaymentStatus.PENDING,
      },
    });

    const totalEarnings = completedPayments.reduce(
      (sum, p) => sum + p.therapistAmount.toNumber(),
      0,
    );

    const pendingAmount = pendingPayments.reduce((sum, p) => sum + p.therapistAmount.toNumber(), 0);

    return {
      therapistId,
      totalEarnings,
      completedPayments: completedPayments.length,
      pendingAmount,
      lastPaymentDate: completedPayments[0]?.completedAt || undefined,
    };
  }

  /**
   * Helper: Map payment to response
   */
  private mapPaymentToResponse(payment: any): CreatePaymentResponse {
    return {
      paymentId: payment.id,
      amountTotal: payment.amountTotal.toNumber(),
      platformFee: payment.platformFee.toNumber(),
      therapistAmount: payment.therapistAmount.toNumber(),
      status: payment.status,
      providerPaymentId: payment.providerPaymentId,
    };
  }
}
