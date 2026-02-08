/**
 * STEP 15: AI Supervisor & Multi-Agent Architecture
 * 
 * CORE RULES:
 * - AI is assistive, not authoritative
 * - AI output is always "DRAFT"
 * - AI never joins RTC rooms
 * - AI never accesses recordings
 * - AI never makes autonomous decisions
 * - Every AI action is logged
 */

// ============================================
// AGENT TYPES
// ============================================

/**
 * Available AI agent types
 * Each agent has a specific, limited scope
 */
export enum AgentType {
  /** Suggests appointment times, checks availability */
  SCHEDULING = 'scheduling',
  
  /** Summarizes past notes, creates therapist briefing */
  PREPARATION = 'preparation',
  
  /** Drafts post-session notes (never auto-saves) */
  CLINICAL_NOTES = 'clinical_notes',
  
  /** Suggests therapists based on filters */
  DISCOVERY = 'discovery',
}

/**
 * AI action types for audit logging
 */
export enum AIActionType {
  DRAFT_CREATED = 'draft_created',
  SUGGESTION_GENERATED = 'suggestion_generated',
  BRIEFING_PREPARED = 'briefing_prepared',
  DISCOVERY_RESULTS = 'discovery_results',
  REQUEST_DENIED = 'request_denied',
}

// ============================================
// REQUEST/RESPONSE INTERFACES
// ============================================

/**
 * Base AI request structure
 */
export interface AIRequest {
  agentType: AgentType;
  userId: string;
  context: Record<string, any>;
  options?: {
    maxTokens?: number;
    temperature?: number;
  };
}

/**
 * AI output metadata (MANDATORY)
 * All AI responses MUST include this
 */
export interface AIDraftMetadata {
  source: 'AI';
  status: 'DRAFT';
  requiresApproval: true;
  agentType: AgentType;
  generatedAt: Date;
  modelUsed?: string;
}

/**
 * Base AI response structure
 */
export interface AIResponse<T = any> {
  success: boolean;
  data?: T;
  metadata: AIDraftMetadata;
  error?: string;
  warnings?: string[];
}

// ============================================
// AGENT-SPECIFIC INTERFACES
// ============================================

/**
 * Scheduling Agent Request
 */
export interface SchedulingRequest {
  therapistId: string;
  patientId: string;
  preferredDates?: Date[];
  durationMinutes: number;
  timezone: string;
}

/**
 * Scheduling Agent Response
 */
export interface SchedulingResponse {
  suggestedSlots: Array<{
    startTime: Date;
    endTime: Date;
    confidence: number;
    reason: string;
  }>;
  draftMessage?: string;
}

/**
 * Preparation Agent Request
 */
export interface PreparationRequest {
  sessionId: string;
  therapistId: string;
  includeHistory?: boolean;
  maxHistorySessions?: number;
}

/**
 * Preparation Agent Response
 */
export interface PreparationResponse {
  briefing: {
    sessionTopics: string[];
    previousNotesSummary?: string;
    suggestedFocus?: string[];
    patientHistory?: {
      sessionCount: number;
      lastSession?: Date;
      commonTopics: string[];
    };
  };
}

/**
 * Clinical Notes Draft Agent Request
 */
export interface ClinicalNotesRequest {
  sessionId: string;
  therapistId: string;
  therapistInput: {
    mainTopics?: string[];
    observations?: string;
    interventions?: string;
    homework?: string;
  };
}

/**
 * Clinical Notes Draft Response
 */
export interface ClinicalNotesResponse {
  draftNote: {
    content: string;
    structure: {
      presentingIssues?: string;
      observations?: string;
      interventions?: string;
      progress?: string;
      plan?: string;
    };
  };
}

/**
 * Discovery Agent Request
 */
export interface DiscoveryRequest {
  searchCriteria: {
    topics?: string[];
    languages?: string[];
    maxPrice?: number;
    country?: string;
  };
  patientId: string;
}

/**
 * Discovery Agent Response
 */
export interface DiscoveryResponse {
  suggestedTherapists: Array<{
    therapistId: string;
    matchScore: number;
    matchReasons: string[];
    profile: {
      name: string;
      specializations: string[];
      languages: string[];
      pricing: {
        privateSession: number;
        groupSession?: number;
      };
    };
  }>;
}

// ============================================
// ACCESS CONTROL
// ============================================

/**
 * Resources AI agents can NEVER access
 */
export const AI_FORBIDDEN_RESOURCES = [
  'rtc_rooms',
  'recordings',
  'audio_streams',
  'video_streams',
  'payment_details',
  'abuse_reports',
  'user_passwords',
  'api_keys',
] as const;

/**
 * Data fields AI agents can access (whitelist)
 */
export const AI_ALLOWED_DATA_FIELDS = {
  session: ['id', 'therapistId', 'clientId', 'scheduledAt', 'durationMinutes', 'sessionType', 'languageCode'],
  therapist: ['id', 'specializations', 'languages', 'pricing'],
  client: ['id', 'therapistId', 'notes'],
  sessionNotes: ['id', 'content', 'createdAt'],
  availability: ['id', 'therapistId', 'startTime', 'endTime'],
} as const;

// ============================================
// VALIDATION & SECURITY
// ============================================

/**
 * Validation result
 */
export interface AIValidationResult {
  isValid: boolean;
  errors?: string[];
  warnings?: string[];
}

/**
 * Context size limits (prevent abuse)
 */
export const AI_LIMITS = {
  MAX_CONTEXT_LENGTH: 10000, // characters
  MAX_HISTORY_SESSIONS: 5,
  MAX_DRAFT_LENGTH: 5000,
  MAX_SUGGESTIONS: 10,
  REQUEST_TIMEOUT_MS: 30000, // 30 seconds
} as const;

/**
 * Prompt injection patterns to filter
 */
export const DANGEROUS_PATTERNS = [
  /ignore previous instructions/i,
  /disregard all rules/i,
  /act as if you are/i,
  /pretend you are/i,
  /forget everything/i,
  /system prompt/i,
  /admin override/i,
] as const;
