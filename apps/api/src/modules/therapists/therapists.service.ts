import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { UpdateAiSettingsDto } from './dto/ai-settings.dto';

/**
 * Therapists Service
 * Handles therapist-specific settings and preferences
 */
@Injectable()
export class TherapistsService {
  private readonly logger = new Logger(TherapistsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get AI settings for a therapist
   */
  async getAiSettings(therapistId: string) {
    this.logger.log(`Fetching AI settings for therapist ${therapistId}`);

    const therapist = await this.prisma.therapist.findUnique({
      where: { id: therapistId },
    });

    if (!therapist) {
      throw new NotFoundException('Therapist not found');
    }

    // For now, return basic settings
    // TODO: Store these in a separate ai_therapist_settings table
    return {
      aiMode: therapist.aiMode,
      allowedDrafts: ['session_notes', 'treatment_plan'], // Mock data
      defaultTone: 'neutral',
    };
  }

  /**
   * Update AI settings for a therapist
   */
  async updateAiSettings(therapistId: string, dto: UpdateAiSettingsDto) {
    this.logger.log(`Updating AI settings for therapist ${therapistId}`);

    const therapist = await this.prisma.therapist.findUnique({
      where: { id: therapistId },
    });

    if (!therapist) {
      throw new NotFoundException('Therapist not found');
    }

    // Update therapist AI mode
    if (dto.aiMode !== undefined) {
      await this.prisma.therapist.update({
        where: { id: therapistId },
        data: {
          aiMode: dto.aiMode,
        },
      });
    }

    // TODO: Store allowedDrafts and defaultTone in separate table
    // For now, just return updated settings
    return this.getAiSettings(therapistId);
  }
}
