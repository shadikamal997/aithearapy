/**
 * STEP 14: Patient-Only Room Access (Subscription + Day Pass)
 * 
 * Pricing:
 * - Subscription: $25/month (recurring)
 * - Day Pass: $3 / 24 hours (one-time)
 */

import { AccessType } from '@prisma/client';

// ============================================
// PRICING CONSTANTS
// ============================================

/** Monthly subscription price for patient-only room access */
export const SUBSCRIPTION_PRICE = 25.00;

/** 24-hour day pass price */
export const DAY_PASS_PRICE = 3.00;

/** Subscription duration in days */
export const SUBSCRIPTION_DURATION_DAYS = 30;

/** Day pass duration in hours */
export const DAY_PASS_DURATION_HOURS = 24;

// ============================================
// REQUEST/RESPONSE INTERFACES
// ============================================

export interface CreateSubscriptionRequest {
  userId: string;
  idempotencyKey?: string;
}

export interface CreateSubscriptionResponse {
  accessId: string;
  accessType: AccessType;
  price: number;
  startsAt: Date;
  endsAt: Date;
  checkoutUrl?: string;
  providerPaymentId?: string;
}

export interface CreateDayPassRequest {
  userId: string;
  idempotencyKey?: string;
}

export interface CreateDayPassResponse {
  accessId: string;
  accessType: AccessType;
  price: number;
  startsAt: Date;
  endsAt: Date;
  checkoutUrl?: string;
  providerPaymentId?: string;
}

export interface AccessValidation {
  hasAccess: boolean;
  access?: {
    id: string;
    accessType: AccessType;
    startsAt: Date;
    endsAt: Date;
    isActive: boolean;
  };
  reason?: string;
}

export interface UserAccessStatus {
  userId: string;
  hasActiveAccess: boolean;
  currentAccess?: {
    id: string;
    accessType: AccessType;
    startsAt: Date;
    endsAt: Date;
    remainingDays: number;
  };
  expirationDate?: Date;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Calculate subscription end date (30 days from start)
 */
export function calculateSubscriptionEndDate(startDate: Date): Date {
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + SUBSCRIPTION_DURATION_DAYS);
  return endDate;
}

/**
 * Calculate day pass end date (24 hours from start)
 */
export function calculateDayPassEndDate(startDate: Date): Date {
  const endDate = new Date(startDate);
  endDate.setHours(endDate.getHours() + DAY_PASS_DURATION_HOURS);
  return endDate;
}

/**
 * Check if access is currently valid
 */
export function isAccessValid(startsAt: Date, endsAt: Date, isActive: boolean): boolean {
  const now = new Date();
  return isActive && now >= startsAt && now < endsAt;
}

/**
 * Calculate remaining days from now until expiration
 */
export function calculateRemainingDays(endsAt: Date): number {
  const now = new Date();
  const remainingMs = endsAt.getTime() - now.getTime();
  return Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
}
