import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async bookSlot(userId: string, data: { slotId: string; topicId: string; languageCode: string }) {
    const { slotId, topicId, languageCode } = data;

    return this.prisma.$transaction(async (tx) => {
      // Load slot + therapist profile and relations
      const slot = await tx.availabilitySlot.findUnique({
        where: { id: slotId },
        include: {
          therapist: {
            include: {
              user: true,
              therapistTopics: true,
              therapistLanguages: { include: { language: true } },
            },
          },
        },
      });

      if (!slot) throw new NotFoundException('Availability slot not found');

      const therapistProfile = slot.therapist;

      // Therapist must be visible/approved and active
      if (!therapistProfile.user || therapistProfile.user.accountStatus !== 'ACTIVE') {
        throw new ForbiddenException('Therapist not active');
      }

      if (therapistProfile.verificationStatus !== 'APPROVED') {
        throw new ForbiddenException('Therapist not verified');
      }

      // Language enforcement
      const speaksLanguage = therapistProfile.therapistLanguages.some((l) => l.language.code === languageCode);
      if (!speaksLanguage) {
        throw new BadRequestException('Therapist does not support requested language');
      }

      // Topic enforcement
      const coversTopic = therapistProfile.therapistTopics.some((t) => t.topicId === topicId);
      if (!coversTopic) {
        throw new BadRequestException('Therapist does not cover requested topic');
      }

      // Capacity check (count active bookings for this slot)
      const activeCount = await tx.session.count({ where: { availabilitySlotId: slot.id, bookingStatus: { not: 'CANCELLED' } } });
      if (slot.maxParticipants && activeCount >= slot.maxParticipants) {
        throw new BadRequestException('Slot is full');
      }

      // Prevent client double-booking same slot
      const client = await tx.client.findFirst({ where: { userId } });

      // Ensure there is no overlapping session for this user with same therapist at same time
      const overlapping = await tx.session.findFirst({
        where: {
          client: { userId },
          therapistId: therapistProfile.therapistId,
          scheduledAt: slot.startTime,
          bookingStatus: { not: 'CANCELLED' },
        },
      });

      if (overlapping) {
        throw new BadRequestException('You already have a booking at this time with this therapist');
      }

      // Audit attempt
      await this.audit.log({ userId, agent: 'patient', action: AuditAction.BOOKING_ATTEMPT, region: therapistProfile.country, metadata: { slotId } });

      // Ensure client exists for this therapist (create lightweight client record if needed)
      let clientRecord = client;
      if (!clientRecord || clientRecord.therapistId !== therapistProfile.therapistId) {
        clientRecord = await tx.client.create({
          data: { userId, therapistId: therapistProfile.therapistId },
        });
      }

      // Create session with PENDING_PAYMENT booking status
      const session = await tx.session.create({
        data: {
          therapistId: therapistProfile.therapistId,
          clientId: clientRecord.id,
          sessionType: slot.maxParticipants && slot.maxParticipants > 1 ? 'group' : 'private',
          languageCode,
          scheduledAt: slot.startTime,
          durationMinutes: therapistProfile.sessionDurationMin || 60,
          status: 'scheduled',
          bookingStatus: 'PENDING_PAYMENT',
          availabilitySlotId: slot.id,
        },
      });

      await this.audit.log({ userId, agent: 'patient', action: AuditAction.BOOKING_CREATED, region: therapistProfile.country, metadata: { slotId, sessionId: session.id } });

      this.logger.log(`User ${userId} created booking ${session.id} for slot ${slot.id}`);
      return session;
    });
  }
}
