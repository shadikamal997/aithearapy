import { Injectable, Logger, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import { RoomType } from '@prisma/client';
import { RtcService } from '../rtc/rtc.service';
import { RtcRole } from '../rtc/rtc.types';
import { PaymentService } from '../payments/payment.service';
import { SubscriptionService } from '../subscriptions/subscription.service';

@Injectable()
export class RoomsService {
  private readonly logger = new Logger(RoomsService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private rtc: RtcService,
    private payment: PaymentService,
    private subscription: SubscriptionService,
  ) {}

  async createRoom(creatorUserId: string, dto: { type: RoomType; name: string; description?: string; languageCode: string; maxParticipants?: number; topicIds: string[] }) {
    // Enforce language & topics
    if (!dto.topicIds || dto.topicIds.length === 0) throw new BadRequestException('At least one topic required');

    // Load user and possible therapist profile
    const user = await this.prisma.user.findUnique({ where: { id: creatorUserId }, include: { therapistProfile: true } });
    if (!user) throw new ForbiddenException('User not found');

    // Patient-only rooms must be created by admins/platform (simplify: require role !== 'therapist')
    if (dto.type === RoomType.PATIENT_ONLY) {
      if (user.role === 'therapist') throw new ForbiddenException('Therapists cannot create patient-only rooms');

      // recording disabled
      const room = await this.prisma.room.create({
        data: {
          type: dto.type,
          name: dto.name,
          description: dto.description,
          languageCode: dto.languageCode,
          recordingEnabled: false,
          maxParticipants: dto.maxParticipants || null,
          roomTopics: { create: dto.topicIds.map((t) => ({ topicId: t })) },
        },
        include: { roomTopics: true },
      });

      await this.audit.log({ userId: creatorUserId, agent: 'system', action: AuditAction.ROOM_CREATED, region: user.region, metadata: { roomId: room.id, type: room.type } });
      return room;
    }

    // For PRIVATE_THERAPY and GROUP_THERAPY: creator must be a therapist and verified/licensed
    if (!user.therapistProfile) throw new ForbiddenException('Only therapists can create therapy rooms');

    const profile = user.therapistProfile;

    if (profile.verificationStatus !== 'APPROVED') throw new ForbiddenException('Therapist not verified');

    // Language enforcement: therapist must support language
    const speaks = await this.prisma.therapistLanguage.findFirst({ where: { therapistId: profile.id, languageCode: dto.languageCode } });
    if (!speaks) throw new BadRequestException('Therapist does not support the requested language');

    // Ensure topics exist and therapist covers them
    const covers = await this.prisma.therapistTopic.findFirst({ where: { therapistId: profile.id, topicId: dto.topicIds[0] } });
    if (!covers) throw new BadRequestException('Therapist must cover at least one of the room topics');

    // recording enabled for therapy rooms (backend enforces)
    const room = await this.prisma.room.create({
      data: {
        type: dto.type,
        therapistId: profile.id,
        name: dto.name,
        description: dto.description,
        languageCode: dto.languageCode,
        recordingEnabled: true,
        maxParticipants: dto.maxParticipants || null,
        roomTopics: { create: dto.topicIds.map((t) => ({ topicId: t })) },
      },
      include: { therapist: true, roomTopics: true },
    });

    await this.audit.log({ userId: creatorUserId, agent: 'therapist', action: AuditAction.ROOM_CREATED, region: profile.country, metadata: { roomId: room.id, type: room.type } });

    this.logger.log(`Room ${room.id} created by user ${creatorUserId}`);
    return room;
  }

  async joinRoom(userId: string, roomId: string) {
    // STEP 11: STRICT JOIN FLOW
    // 1. User authenticated (handled by guard)
    // 2. User account ACTIVE
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { therapistProfile: true } });
    if (!user || user.accountStatus !== 'ACTIVE') throw new ForbiddenException('User not active');

    // STEP 15: CRITICAL - AI AGENTS CAN NEVER JOIN RTC ROOMS
    // This is a fail-safe to prevent any AI system from accessing live sessions
    if (user.email?.includes('ai-agent') || user.role === 'support') {
      // Support role used as placeholder for AI (no dedicated AI role yet)
      // In production, add dedicated 'ai_agent' role to UserRole enum
      this.logger.warn(`AI agent attempted to join room ${roomId} - DENIED`);
      throw new ForbiddenException('AI agents cannot join live sessions - this is a security violation');
    }

    // 3. Room exists & active
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, include: { roomTopics: true, therapist: true } });
    if (!room || !room.isActive) throw new NotFoundException('Room not found');

    // 4. Room language matches user language
    const userLang = user.language;
    if (userLang && userLang !== room.languageCode) throw new BadRequestException('User language does not match room language');

    // 5. Room access valid
    if (room.type === RoomType.PATIENT_ONLY) {
      // STEP 14: Patient-only rooms require active subscription or day pass
      if (user.role === 'therapist') throw new ForbiddenException('Therapists cannot join patient-only rooms');

      // Validate subscription/day pass
      const accessValidation = await this.subscription.validateAccess(userId);

      if (!accessValidation.hasAccess) {
        this.logger.warn(
          `Subscription validation failed for user ${userId} in patient-only room ${roomId}: ${accessValidation.reason}`,
        );
        throw new ForbiddenException(
          `You need an active subscription ($25/month) or day pass ($3/24h) to join patient-only rooms. Reason: ${accessValidation.reason}`,
        );
      }

      this.logger.log(`Subscription validated for user ${userId} - Access type: ${accessValidation.access?.accessType}`);
    } else {
      // STEP 13: Therapy rooms require CONFIRMED payment
      // Check for active session with confirmed booking
      const session = await this.prisma.session.findFirst({
        where: {
          therapistId: room.therapist?.therapistId || '',
          client: { userId },
          scheduledAt: { lte: new Date() },
        },
        orderBy: { scheduledAt: 'desc' },
      });

      if (!session) {
        throw new ForbiddenException('No session found for this room');
      }

      // CRITICAL: Validate payment before allowing access
      const paymentValidation = await this.payment.validatePaymentForAccess(session.id, userId);

      if (!paymentValidation.isValid) {
        this.logger.warn(
          `Payment validation failed for user ${userId} in room ${roomId}: ${paymentValidation.reason}`,
        );
        throw new ForbiddenException(
          paymentValidation.reason || 'Payment required before joining session',
        );
      }

      this.logger.log(`Payment validated for user ${userId} in room ${roomId}`);
    }

    // 6. Recording rules applied (server-decided)
    const recordingEnabled = room.recordingEnabled;

    // 7. Determine RTC role
    let rtcRole: RtcRole = RtcRole.PARTICIPANT;
    if (room.therapistId && user.therapistProfile?.id === room.therapistId) {
      rtcRole = RtcRole.MODERATOR;
    }

    // 8. Generate RTC token
    const token = await this.rtc.generateToken({
      roomId: room.id,
      userId,
      role: rtcRole,
      recordingEnabled,
      ttlMinutes: 10,
    });

    // 9. Create participant record
    const participant = await this.prisma.roomParticipant.create({ data: { roomId: room.id, userId } });

    // 10. Audit log
    await this.audit.log({
      userId,
      agent: 'user',
      action: AuditAction.ROOM_PARTICIPANT_JOINED,
      region: user.region,
      metadata: { roomId, rtcRole, recordingEnabled },
    });

    await this.audit.log({
      userId,
      agent: 'system',
      action: AuditAction.TOKEN_GENERATED,
      region: user.region,
      metadata: { roomId, role: rtcRole, recordingEnabled, expiresAt: token.expiresAt },
    });

    this.logger.log(`User ${userId} joined room ${roomId} with role ${rtcRole}, recording=${recordingEnabled}`);

    return {
      participant,
      token,
      room: {
        id: room.id,
        name: room.name,
        type: room.type,
        recordingEnabled,
      },
      role: rtcRole,
    };
  }

  async leaveRoom(userId: string, roomId: string) {
    const participant = await this.prisma.roomParticipant.findFirst({ where: { roomId, userId } });
    if (!participant) return { success: true };

    await this.prisma.roomParticipant.update({ where: { id: participant.id }, data: { leftAt: new Date() } });
    await this.audit.log({ userId, agent: 'user', action: AuditAction.ROOM_PARTICIPANT_LEFT, region: 'US', metadata: { roomId } });
    return { success: true };
  }

  /**
   * STEP 11: Kick participant (moderator only)
   */
  async kickParticipant(moderatorUserId: string, roomId: string, participantUserId: string) {
    // Verify moderator is room owner (therapist)
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, include: { therapist: true } });
    if (!room) throw new NotFoundException('Room not found');

    const moderator = await this.prisma.user.findUnique({ where: { id: moderatorUserId }, include: { therapistProfile: true } });
    if (!moderator || !moderator.therapistProfile) throw new ForbiddenException('Only therapists can kick participants');

    if (room.therapistId !== moderator.therapistProfile.id) throw new ForbiddenException('Only room owner can kick participants');

    // Mark participant as left
    await this.prisma.roomParticipant.updateMany({
      where: { roomId, userId: participantUserId, leftAt: null },
      data: { leftAt: new Date() },
    });

    await this.audit.log({
      userId: moderatorUserId,
      agent: 'therapist',
      action: AuditAction.PARTICIPANT_KICKED,
      region: room.therapist?.country || 'US',
      metadata: { roomId, kickedUserId: participantUserId },
    });

    this.logger.log(`Moderator ${moderatorUserId} kicked user ${participantUserId} from room ${roomId}`);
    return { success: true };
  }

  /**
   * STEP 11: End room (moderator only)
   */
  async endRoom(moderatorUserId: string, roomId: string) {
    // Verify moderator is room owner
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, include: { therapist: true } });
    if (!room) throw new NotFoundException('Room not found');

    const moderator = await this.prisma.user.findUnique({ where: { id: moderatorUserId }, include: { therapistProfile: true } });
    if (!moderator || !moderator.therapistProfile) throw new ForbiddenException('Only therapists can end rooms');

    if (room.therapistId !== moderator.therapistProfile.id) throw new ForbiddenException('Only room owner can end room');

    // Mark room as inactive
    await this.prisma.room.update({ where: { id: roomId }, data: { isActive: false } });

    // Mark all active participants as left
    await this.prisma.roomParticipant.updateMany({
      where: { roomId, leftAt: null },
      data: { leftAt: new Date() },
    });

    await this.audit.log({
      userId: moderatorUserId,
      agent: 'therapist',
      action: AuditAction.ROOM_ENDED,
      region: room.therapist?.country || 'US',
      metadata: { roomId },
    });

    this.logger.log(`Moderator ${moderatorUserId} ended room ${roomId}`);
    return { success: true };
  }
}
