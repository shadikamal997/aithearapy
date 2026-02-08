/**
 * STEP 12: Recording Storage Interface
 * 
 * CRITICAL DESIGN:
 * - This is a MOCK implementation
 * - Real implementation would use AWS S3, Azure Blob, GCP Storage
 * - Recordings are stored in ENCRYPTED object storage
 * - Access via SIGNED URLs only (time-limited)
 * - NO public access, NO CDN
 */

export interface RecordingMetadata {
  recordingId: string;
  roomId: string;
  sessionId: string;
  therapistId: string;
  storageUrl: string;
  durationSec: number;
}

export interface SignedUrlRequest {
  recordingId: string;
  userId: string;
  expiresInMinutes?: number; // default 15 minutes
}

export interface SignedUrlResponse {
  url: string;
  expiresAt: Date;
}

export interface CreateRecordingRequest {
  roomId: string;
  sessionId: string;
  therapistId: string;
  durationSec: number;
  fileKey: string; // S3/storage key
}
