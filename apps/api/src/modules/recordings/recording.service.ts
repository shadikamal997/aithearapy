import { Injectable, Logger, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { CreateRecordingRequest, SignedUrlRequest, SignedUrlResponse } from './recording.types';
import * as crypto from 'crypto';

/**
 * STEP 12: Recording Service
 * 
 * CRITICAL PRINCIPLES:
 * - Recordings are metadata only (NOT raw files)
 * - Storage via encrypted object storage (S3/Azure/GCP)
 * - Access via signed URLs (time-limited)
 * - NO AI processing
 * - NO transcription
 * - NO automated analysis
 * - Retention policy enforced (90 days default)
 * - Access logged
 */
@Injectable()
export class RecordingService {
  private readonly logger = new Logger(RecordingService.name);
  private readonly RETENTION_DAYS = 90;
  private readonly SIGNED_URL_TTL_MINUTES = 15;

  constructor(private prisma: PrismaService, private audit: AuditService) {}

  /**
   * Create recording metadata after RTC session ends
   * 
   * MOCK: Real implementation would:
   * - Upload to S3/Azure/GCP with server-side encryption
   * - Store only metadata in database
   * - Delete local temp files
   * 
   * @param request Recording creation request
   * @returns Recording metadata
   */
  async createRecording(request: CreateRecordingRequest) {
    const { roomId, sessionId, therapistId, durationSec, fileKey } = request;

    // Verify session exists and has recording consent
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { therapist: { include: { user: true } } },
    });

    if (!session) throw new NotFoundException('Session not found');

    if (!session.recordingConsent) {
      throw new ForbiddenException('Recording consent not given');
    }

    // Verify room exists and recording is enabled
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found');

    if (!room.recordingEnabled) {
      throw new ForbiddenException('Recording not enabled for this room');
    }

    // MOCK: Generate storage URL (would be real S3/Azure URL)
    const storageUrl = this.generateStorageUrl(fileKey);

    const recording = await this.prisma.recording.create({
      data: {
        roomId,
        sessionId,
        therapistId,
        storageUrl,
        durationSec,
      },
    });

    await this.audit.log({
      userId: session.therapist.userId,
      agent: 'system',
      action: AuditAction.RECORDING_ENDED,
      region: session.therapist.user.country || 'US',
      metadata: { recordingId: recording.id, sessionId, durationSec },
    });

    this.logger.log(`Recording ${recording.id} created for session ${sessionId}`);
    return recording;
  }

  /**
   * Generate signed URL for recording access
   * 
   * MOCK: Real implementation would:
   * - Call S3.getSignedUrl() or Azure SAS token
   * - Return time-limited URL
   * - Log access attempt
   * 
   * @param request Signed URL request
   * @param requestingUserId User requesting access
   * @returns Signed URL with expiry
   */
  async getSignedUrl(request: SignedUrlRequest, requestingUserId: string): Promise<SignedUrlResponse> {
    const { recordingId, expiresInMinutes = this.SIGNED_URL_TTL_MINUTES } = request;

    // STEP 15: CRITICAL - Fetch requesting user to check if AI
    const requestingUser = await this.prisma.user.findUnique({
      where: { id: requestingUserId },
    });

    if (!requestingUser) throw new NotFoundException('User not found');

    // STEP 15: AI AGENTS CAN NEVER ACCESS RECORDINGS
    if (requestingUser.email?.includes('ai-agent') || requestingUser.role === 'support') {
      this.logger.warn(`AI agent attempted to access recording ${recordingId} - DENIED`);
      throw new ForbiddenException('AI systems cannot access recordings - this is a security violation');
    }

    const recording = await this.prisma.recording.findUnique({
      where: { id: recordingId },
      include: {
        session: {
          include: {
            client: true,
            therapist: { include: { user: true } },
          },
        },
        room: true,
      },
    });

    if (!recording) throw new NotFoundException('Recording not found');

    // Check if deleted (retention policy)
    if (recording.deletedAt) {
      throw new ForbiddenException('Recording has been deleted per retention policy');
    }

    // Validate access permissions
    await this.validateAccess(recording, requestingUserId);

    // MOCK: Generate signed URL (would use S3 SDK)
    const signedUrl = this.generateSignedUrl(recording.storageUrl, expiresInMinutes);
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    // Audit log access
    await this.audit.log({
      userId: requestingUserId,
      agent: 'user',
      action: AuditAction.RECORDING_ACCESSED,
      region: recording.session.therapist.user.country || 'US',
      metadata: { recordingId, sessionId: recording.sessionId, expiresAt },
    });

    this.logger.log(`Signed URL generated for recording ${recordingId} by user ${requestingUserId}`);

    return { url: signedUrl, expiresAt };
  }

  /**
   * Validate user access to recording
   * 
   * ACCESS RULES:
   * - Therapist: YES (always)
   * - Patient (in session): Configurable (TODO: add patient access setting)
   * - Admin: Restricted (requires special permission)
   * - Other users: NO
   * - AI: NEVER
   * 
   * @param recording Recording with relations
   * @param userId User requesting access
   */
  private async validateAccess(recording: any, userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { therapistProfile: true },
    });

    if (!user) throw new ForbiddenException('User not found');

    // Therapist (owner) has access
    if (user.therapistProfile?.id === recording.therapistId) {
      return true;
    }

    // Patient access (if in session)
    if (recording.session.client.userId === userId) {
      // TODO: Check patient recording access setting
      // For now, allow patient access to their own sessions
      return true;
    }

    // Admin access (restricted)
    if (user.role === 'admin') {
      // TODO: Check admin recording access permission
      this.logger.warn(`Admin ${userId} accessing recording ${recording.id}`);
      return true;
    }

    // All other access denied
    throw new ForbiddenException('Access denied to recording');
  }

  /**
   * Check retention policy and mark old recordings for deletion
   * 
   * RETENTION RULE: 90 days default
   * - After retention period: mark as deleted
   * - Actual file deletion happens in background job
   * 
   * @returns Count of recordings marked for deletion
   */
  async enforceRetentionPolicy(): Promise<number> {
    const retentionDate = new Date();
    retentionDate.setDate(retentionDate.getDate() - this.RETENTION_DAYS);

    const expiredRecordings = await this.prisma.recording.findMany({
      where: {
        createdAt: { lt: retentionDate },
        deletedAt: null,
      },
      include: {
        session: {
          include: {
            therapist: true,
          },
        },
      },
    });

    for (const recording of expiredRecordings) {
      await this.prisma.recording.update({
        where: { id: recording.id },
        data: { deletedAt: new Date() },
      });

      await this.audit.log({
        userId: recording.session.therapist.userId,
        agent: 'system',
        action: AuditAction.RECORDING_DELETED,
        region: 'US',
        metadata: { recordingId: recording.id, reason: 'retention_policy' },
      });

      this.logger.log(`Recording ${recording.id} marked for deletion (retention policy)`);
    }

    return expiredRecordings.length;
  }

  /**
   * MOCK: Generate storage URL
   * Real implementation: Upload to S3 and return URL
   */
  private generateStorageUrl(fileKey: string): string {
    // MOCK: Would be real S3/Azure URL
    return `s3://therapy-recordings-encrypted/${fileKey}`;
  }

  /**
   * MOCK: Generate signed URL
   * Real implementation: Use S3.getSignedUrl() or Azure SAS
   */
  private generateSignedUrl(storageUrl: string, expiresInMinutes: number): string {
    // MOCK: Hash-based signed URL
    const expires = Date.now() + expiresInMinutes * 60 * 1000;
    const signature = crypto
      .createHash('sha256')
      .update(`${storageUrl}:${expires}:${process.env.STORAGE_SECRET || 'mock-secret'}`)
      .digest('hex');

    return `${storageUrl}?expires=${expires}&signature=${signature}`;
  }
}
