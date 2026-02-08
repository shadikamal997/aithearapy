import { Injectable, Logger } from '@nestjs/common';
import { GenerateTokenRequest, RtcToken, RtcRole } from './rtc.types';
import * as crypto from 'crypto';

/**
 * STEP 11: RTC Service
 * 
 * CRITICAL DESIGN:
 * - RTC provider is abstracted
 * - This is a MOCK implementation
 * - Replace with real provider (Agora, Twilio, Daily, etc.)
 * - Token generation MUST be server-side only
 * - Frontend NEVER sees provider credentials
 * 
 * SECURITY RULES:
 * - Tokens are short-lived (default 10 min)
 * - Tokens are room-scoped
 * - Tokens are role-scoped
 * - Recording flag is server-decided (non-negotiable)
 */
@Injectable()
export class RtcService {
  private readonly logger = new Logger(RtcService.name);

  /**
   * Generate RTC token for room access
   * 
   * MOCK IMPLEMENTATION:
   * - Real implementation would call provider SDK
   * - Provider examples: Agora, Twilio, Daily, LiveKit
   * - Token MUST include: roomId, userId, role, recording flag
   * 
   * @param request Token generation request
   * @returns RTC token with expiry
   */
  async generateToken(request: GenerateTokenRequest): Promise<RtcToken> {
    const { roomId, userId, role, recordingEnabled, ttlMinutes = 10 } = request;

    // MOCK: Generate a fake token
    // Real implementation would call provider SDK
    const tokenPayload = JSON.stringify({
      roomId,
      userId,
      role,
      recordingEnabled,
      iat: Date.now(),
    });

    const token = crypto
      .createHash('sha256')
      .update(tokenPayload + process.env.RTC_SECRET || 'mock-secret')
      .digest('hex');

    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    this.logger.log(
      `Generated RTC token for user ${userId} in room ${roomId} with role ${role}, recording=${recordingEnabled}`,
    );

    return {
      token,
      roomId,
      userId,
      role,
      recordingEnabled,
      expiresAt,
    };
  }

  /**
   * Validate token (for future use)
   * 
   * @param token Token to validate
   * @returns True if valid
   */
  async validateToken(token: string): Promise<boolean> {
    // MOCK: Always return true
    // Real implementation would verify with provider
    return true;
  }

  /**
   * Revoke token (for future use)
   * 
   * @param token Token to revoke
   */
  async revokeToken(token: string): Promise<void> {
    // MOCK: No-op
    // Real implementation would revoke with provider
    this.logger.log(`Token revoked: ${token.substring(0, 8)}...`);
  }
}
