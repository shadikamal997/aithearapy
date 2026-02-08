/**
 * Shared types and enums for the therapy platform
 * Import from @therapy-platform/shared
 */

// Roles and session types
export { UserRole, SessionStatus, AgentType } from './roles';

// Regional compliance
export { Region, ConsentType, type RegionConfig } from './regions';

// Audit and compliance
export { AuditAction, type AuditLogEntry, type AuditQueryParams } from './audit';

// Safety and crisis handling
export { RiskLevel, FlagSource, type SafetyFlagData } from './safety';

// Permissions and access control
export { Permission, RolePermissions } from './permissions';

// Database types and enums
export {
  SessionType,
  AiMode,
  DraftType,
  ApprovalStatus,
  FlagLevel,
  type MoodScores,
  type AiActivity,
  type TherapistLicense,
  type RegionSettings,
  type UserPreferences,
  type Consent,
  type AiDraftData,
  type SessionData,
} from './database';
