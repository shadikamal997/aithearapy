/**
 * Database-specific enums and types
 * These match the Prisma schema exactly
 */

// ============================================
// SESSION TYPES
// ============================================

export enum SessionType {
  PRIVATE = 'private',
  GROUP = 'group'
}

export enum AiMode {
  OFF = 'off',        // AI completely disabled
  ASSIST = 'assist',  // AI suggests, therapist decides
  SUGGEST = 'suggest' // AI provides options only
}

// ============================================
// AI DRAFTS & APPROVAL
// ============================================

export enum DraftType {
  SUMMARY = 'summary',
  ACTION_ITEMS = 'action_items',
  TREATMENT_PLAN = 'treatment_plan',
  SESSION_NOTES = 'session_notes',
  PROGRESS_REPORT = 'progress_report'
}

export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EDITED = 'edited'
}

// ============================================
// SAFETY & FLAGS
// ============================================

export enum FlagSource {
  AI = 'ai',
  THERAPIST = 'therapist',
  SYSTEM = 'system'
}

export enum FlagLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// ============================================
// MOOD TRACKING
// ============================================

export interface MoodScores {
  moodScore: number;    // 1-10
  energyScore: number;  // 1-10
  anxietyScore: number; // 1-10
}

// ============================================
// AI ACTIVITY
// ============================================

export interface AiActivity {
  agentType: string;
  triggeredBy: string;
  inputSummary: string;
  outputSummary: string;
  country: string;
  timestamp: Date;
}

// ============================================
// THERAPIST LICENSE
// ============================================

export interface TherapistLicense {
  licenseNumber: string;
  licenseCountry: string;
  specialization: string[];
}

// ============================================
// REGION SETTINGS
// ============================================

export interface RegionSettings {
  country: string;
  regulation: string;
  aiAllowed: boolean;
  recordingAllowed: boolean;
  crisisFlow: string;
}

// ============================================
// USER PREFERENCES
// ============================================

export interface UserPreferences {
  aiEnabled: boolean;
  preferredTone?: string;
  preferredLanguage?: string;
}

// ============================================
// CONSENT RECORD
// ============================================

export interface Consent {
  userId: string;
  consentType: string;
  version: string;
  acceptedAt: Date;
}

// ============================================
// SAFETY FLAG
// ============================================

export interface SafetyFlagData {
  clientId: string;
  source: FlagSource;
  level: FlagLevel;
  note: string;
  createdAt: Date;
}

// ============================================
// AI DRAFT
// ============================================

export interface AiDraftData {
  id: string;
  sessionId: string;
  agentType: string;
  draftType: DraftType;
  content: string;
  createdAt: Date;
  approval?: {
    status: ApprovalStatus;
    therapistId: string;
    approvedAt: Date;
    editedContent?: string;
  };
}

// ============================================
// SESSION DATA
// ============================================

export interface SessionData {
  id: string;
  therapistId: string;
  clientId: string;
  sessionType: SessionType;
  scheduledAt: Date;
  durationMinutes: number;
  status: string;
  createdAt: Date;
}
