/**
 * Audit Actions - Shared Contract
 * 
 * COMPLIANCE REQUIREMENT:
 * Every AI-related action and sensitive human action MUST be logged.
 * 
 * These enums provide standardized action values for legal audit trails.
 */

export enum AuditAction {
  /** AI draft was created from session data */
  AI_DRAFT_CREATED = 'ai_draft_created',
  
  /** Therapist approved an AI draft, creating final note */
  AI_DRAFT_APPROVED = 'ai_draft_approved',
  
  /** Therapist rejected an AI draft */
  AI_DRAFT_REJECTED = 'ai_draft_rejected',
  
  /** Therapist viewed an AI draft (optional tracking) */
  AI_DRAFT_VIEWED = 'ai_draft_viewed',
  
  /** Manual note created without AI assistance */
  MANUAL_NOTE_CREATED = 'manual_note_created',
  
  /** AI features disabled for therapist */
  AI_DISABLED = 'ai_disabled',
  
  /** AI features enabled for therapist */
  AI_ENABLED = 'ai_enabled',
  
  /** Client's AI consent was updated */
  CONSENT_UPDATED = 'consent_updated',
  
  /** Safety flag raised by AI or human */
  SAFETY_FLAG_RAISED = 'safety_flag_raised',
  
  /** Session was created */
  SESSION_CREATED = 'session_created',
  
  /** Session was completed */
  SESSION_COMPLETED = 'session_completed',

  /** STEP 6: Therapist profile was updated */
  PROFILE_UPDATED = 'profile_updated',

  /** STEP 6: Session prices were changed */
  PRICE_CHANGED = 'price_changed',

  /** STEP 6: Profile visibility was changed (automatic) */
  VISIBILITY_CHANGED = 'visibility_changed',

  /** STEP 6: Admin manually synced visibility */
  VISIBILITY_SYNCED = 'visibility_synced',

  /** STEP 8: Patient created a review after session */
  REVIEW_CREATED = 'review_created',

  /** STEP 8: Admin approved a review for public display */
  REVIEW_APPROVED = 'review_approved',

  /** STEP 8: Admin rejected a review */
  REVIEW_REJECTED = 'review_rejected',

  /** STEP 8: Review was reported for abuse */
  REVIEW_REPORTED = 'review_reported',
  
  /** STEP 9: Therapist availability slot created */
  SLOT_CREATED = 'slot_created',

  /** STEP 9: Therapist availability slot deleted */
  SLOT_DELETED = 'slot_deleted',

  /** STEP 9: Patient attempted to book a slot */
  BOOKING_ATTEMPT = 'booking_attempt',

  /** STEP 9: Booking created (pending payment) */
  BOOKING_CREATED = 'booking_created',

  /** STEP 9: Booking locked/reserved for payment flow */
  BOOKING_LOCKED = 'booking_locked',
  
  /** STEP 10: Room created */
  ROOM_CREATED = 'room_created',

  /** STEP 10: Participant joined a room */
  ROOM_PARTICIPANT_JOINED = 'room_participant_joined',

  /** STEP 10: Participant left a room */
  ROOM_PARTICIPANT_LEFT = 'room_participant_left',

  /** STEP 10: Moderator action in room (kick/end) */
  ROOM_MOD_ACTION = 'room_mod_action',
  
  /** STEP 11: RTC token generated for room access */
  TOKEN_GENERATED = 'token_generated',

  /** STEP 11: Participant kicked from room by moderator */
  PARTICIPANT_KICKED = 'participant_kicked',

  /** STEP 11: Room ended by moderator */
  ROOM_ENDED = 'room_ended',
  
  /** STEP 12: Recording started */
  RECORDING_STARTED = 'recording_started',

  /** STEP 12: Recording ended and stored */
  RECORDING_ENDED = 'recording_ended',

  /** STEP 12: Recording accessed (download) */
  RECORDING_ACCESSED = 'recording_accessed',

  /** STEP 12: Recording deleted (retention policy) */
  RECORDING_DELETED = 'recording_deleted',

  /** STEP 13: Payment created (pending) */
  PAYMENT_CREATED = 'payment_created',

  /** STEP 13: Payment completed successfully */
  PAYMENT_COMPLETED = 'payment_completed',

  /** STEP 13: Payment failed */
  PAYMENT_FAILED = 'payment_failed',

  /** STEP 13: Payment refunded */
  PAYMENT_REFUNDED = 'payment_refunded',

  /** STEP 13: Commission calculated */
  COMMISSION_CALCULATED = 'commission_calculated',

  /** STEP 14: Patient subscription created ($25/month) */
  SUBSCRIPTION_CREATED = 'subscription_created',

  /** STEP 14: Subscription auto-renewed */
  SUBSCRIPTION_RENEWED = 'subscription_renewed',

  /** STEP 14: Day pass purchased ($3/24h) */
  DAY_PASS_PURCHASED = 'day_pass_purchased',

  /** STEP 14: Access expired (automatic) */
  ACCESS_EXPIRED = 'access_expired',

  /** STEP 14: Access revoked due to ban */
  ACCESS_REVOKED_BAN = 'access_revoked_ban',
}

/**
 * Audit log entry interface
 */
export interface AuditLogEntry {
  id: string;
  userId: string;
  agent: string;
  action: AuditAction;
  region: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

/**
 * Audit query parameters
 */
export interface AuditQueryParams {
  userId?: string;
  action?: AuditAction;
  agent?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}
