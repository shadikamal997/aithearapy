/**
 * User Roles - Shared Contract
 * Define once, use everywhere.
 * 
 * AUTHORITY HIERARCHY:
 * Admin > Therapist > Client > AI (no authority)
 */
export enum UserRole {
  /** Platform administrator with full access */
  ADMIN = 'admin',
  
  /** Licensed therapist who can conduct sessions */
  THERAPIST = 'therapist',
  
  /** Client receiving therapy services */
  CLIENT = 'client',
  
  /** Support staff with limited access */
  SUPPORT = 'support',
  
  /** Supervisor who can review sessions and approve actions */
  SUPERVISOR = 'supervisor'
}

/**
 * Authority Hierarchy
 * Backend enforces authority (not frontend)
 */
export const ROLE_HIERARCHY = {
  [UserRole.ADMIN]: 5,
  [UserRole.SUPERVISOR]: 4,
  [UserRole.THERAPIST]: 3,
  [UserRole.SUPPORT]: 2,
  [UserRole.CLIENT]: 1,
};

/**
 * Check if a role has authority over another
 * Therapists always outrank AI
 */
export function hasAuthority(role: UserRole, targetRole: UserRole): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[targetRole];
}

/**
 * Session status tracking
 */
export enum SessionStatus {
  SCHEDULED = 'scheduled',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show'
}

/**
 * AI Agent types for different therapeutic tasks
 */
export enum AgentType {
  /** Takes session notes automatically */
  NOTE_TAKER = 'note_taker',
  
  /** Analyzes session for insights */
  ANALYZER = 'analyzer',
  
  /** Generates treatment recommendations */
  RECOMMENDATION_ENGINE = 'recommendation_engine',
  
  /** Monitors for crisis/risk situations */
  SAFETY_MONITOR = 'safety_monitor',
  
  /** Handles administrative tasks */
  ADMIN_ASSISTANT = 'admin_assistant'
}
