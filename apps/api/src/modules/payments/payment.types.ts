import { PaymentStatus } from '@prisma/client';

/**
 * STEP 13: Payment Types
 * 
 * CRITICAL RULES:
 * - Commission is ALWAYS 10% (server-side only)
 * - Prices fetched from therapist profile (never trust client)
 * - Payment required before session confirmation
 * - No payment = no RTC token
 */

export interface CreatePaymentRequest {
  sessionId: string;
  patientId: string;
  idempotencyKey?: string; // Prevents double payment
}

export interface CreatePaymentResponse {
  paymentId: string;
  amountTotal: number;
  platformFee: number;
  therapistAmount: number;
  status: PaymentStatus;
  providerPaymentId?: string;
  checkoutUrl?: string; // For payment provider redirect
}

export interface ConfirmPaymentRequest {
  paymentId: string;
  providerPaymentId: string;
  providerName: string;
}

export interface TherapistEarnings {
  therapistId: string;
  totalEarnings: number;
  completedPayments: number;
  pendingAmount: number;
  lastPaymentDate?: Date;
}

export interface PaymentValidation {
  isValid: boolean;
  payment?: any;
  reason?: string;
}

/**
 * Platform commission rate (immutable)
 */
export const PLATFORM_COMMISSION_RATE = 0.10; // 10%

/**
 * Calculate commission breakdown
 * 
 * SECURITY: This calculation MUST only happen server-side
 */
export function calculateCommission(totalAmount: number): {
  platformFee: number;
  therapistAmount: number;
} {
  const platformFee = Math.round(totalAmount * PLATFORM_COMMISSION_RATE * 100) / 100;
  const therapistAmount = Math.round((totalAmount - platformFee) * 100) / 100;

  return {
    platformFee,
    therapistAmount,
  };
}
