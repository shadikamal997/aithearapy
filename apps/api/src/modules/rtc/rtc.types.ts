/**
 * STEP 11: RTC Role Mapping
 * 
 * RTC provider only understands generic roles.
 * Backend maps business roles to RTC roles.
 */
export enum RtcRole {
  MODERATOR = 'moderator',
  PARTICIPANT = 'participant',
}

/**
 * RTC Token Payload
 * 
 * All tokens include:
 * - roomId: which room
 * - userId: who is joining
 * - role: what permissions
 * - recordingEnabled: recording flag (server-decided)
 * - expiresAt: token expiry
 */
export interface RtcToken {
  token: string;
  roomId: string;
  userId: string;
  role: RtcRole;
  recordingEnabled: boolean;
  expiresAt: Date;
}

/**
 * RTC Token Generation Request
 */
export interface GenerateTokenRequest {
  roomId: string;
  userId: string;
  role: RtcRole;
  recordingEnabled: boolean;
  ttlMinutes?: number; // default 10 minutes
}
