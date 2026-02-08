/**
 * AI Queue Constants
 * 
 * All AI jobs go through these queues for:
 * - Reliability (retry logic)
 * - Cost control (rate limiting)
 * - Performance (async processing)
 * - Audit trails (job tracking)
 */

export const AI_QUEUE = 'ai-jobs';

/**
 * Job Types
 */
export enum AiJobType {
  SESSION_DRAFT = 'session-draft',
  CLIENT_SUPPORT = 'client-support',
  BATCH_SUMMARY = 'batch-summary',
}

/**
 * Job Data Interfaces
 */
export interface SessionDraftJobData {
  sessionId: string;
  userId: string;
  therapistId: string;
  action: 'session-summary' | 'treatment-suggestion' | 'action-items';
  payload: Record<string, any>;
  country: string;
}

export interface ClientSupportJobData {
  clientId: string;
  userId: string;
  action: 'reflection' | 'coping-technique' | 'journaling' | 'mood-check-in';
  payload: Record<string, any>;
  country: string;
}

/**
 * Job Options
 */
export const DEFAULT_JOB_OPTIONS = {
  attempts: 3, // Retry up to 3 times
  backoff: {
    type: 'exponential' as const,
    delay: 5000, // Start with 5s, then 10s, then 20s
  },
  removeOnComplete: {
    age: 7 * 24 * 60 * 60, // Keep completed jobs for 7 days
    count: 1000, // Keep max 1000 completed jobs
  },
  removeOnFail: {
    age: 30 * 24 * 60 * 60, // Keep failed jobs for 30 days
    count: 5000, // Keep max 5000 failed jobs
  },
};

/**
 * Rate Limiting Constants
 */
export const RATE_LIMITS = {
  MAX_DRAFTS_PER_THERAPIST_PER_DAY: 100,
  MAX_SUPPORT_MESSAGES_PER_CLIENT_PER_DAY: 50,
  MAX_CONCURRENT_AI_JOBS: 10,
  MAX_TOKENS_PER_SESSION: 8000,
};
