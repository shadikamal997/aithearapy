import { Injectable, Logger, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';

@Injectable()
export class AvailabilityService {
  private readonly logger = new Logger(AvailabilityService.name);

  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async createAvailability(therapistUserId: string, data: { startTime: string; endTime: string; isRecurring?: boolean; maxParticipants?: number; }) {
    // Validate times
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      throw new BadRequestException('Invalid start/end times');
    }

    // Ensure future
    if (end <= new Date()) {
      throw new BadRequestException('Cannot create slots in the past');
    }

    // Find therapist profile by user id
    const profile = await this.prisma.therapistProfile.findUnique({ where: { userId: therapistUserId } });
    if (!profile) throw new ForbiddenException('Therapist profile not found');

    // Prevent overlapping slots for this therapist
    const overlap = await this.prisma.availabilitySlot.findFirst({
      where: {
        therapistId: profile.id,
        AND: [
          { startTime: { lt: end } },
          { endTime: { gt: start } },
        ],
      },
    });

    if (overlap) {
      throw new BadRequestException('Overlapping availability slot exists');
    }

    const slot = await this.prisma.availabilitySlot.create({
      data: {
        therapistId: profile.id,
        startTime: start,
        endTime: end,
        isRecurring: data.isRecurring || false,
        maxParticipants: data.maxParticipants || null,
      },
    });

    await this.audit.log({
      userId: therapistUserId,
      agent: 'therapist',
      action: AuditAction.SLOT_CREATED,
      region: profile.country,
      metadata: { slotId: slot.id, startTime: slot.startTime, endTime: slot.endTime },
    });

    this.logger.log(`Availability slot ${slot.id} created by therapist ${therapistUserId}`);
    return slot;
  }

  async deleteAvailability(therapistUserId: string, slotId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({ where: { userId: therapistUserId } });
    if (!profile) throw new ForbiddenException('Therapist profile not found');

    const slot = await this.prisma.availabilitySlot.findUnique({ where: { id: slotId } });
    if (!slot || slot.therapistId !== profile.id) throw new ForbiddenException('Slot not found or not owned by therapist');

    // TODO: optionally check for existing bookings and prevent delete if active bookings

    await this.prisma.availabilitySlot.delete({ where: { id: slotId } });

    await this.audit.log({
      userId: therapistUserId,
      agent: 'therapist',
      action: AuditAction.SLOT_DELETED,
      region: profile.country,
      metadata: { slotId },
    });

    return { success: true };
  }

  async listAvailability(therapistUserId: string) {
    const profile = await this.prisma.therapistProfile.findUnique({ where: { userId: therapistUserId } });
    if (!profile) throw new ForbiddenException('Therapist profile not found');

    return this.prisma.availabilitySlot.findMany({ where: { therapistId: profile.id }, orderBy: { startTime: 'asc' } });
  }
}
