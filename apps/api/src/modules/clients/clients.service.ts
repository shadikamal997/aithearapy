import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { CreateMoodLogDto } from './dto/mood-log.dto';

/**
 * Clients Service
 * Handles client engagement features like mood logging
 */
@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a mood log entry
   */
  async createMoodLog(clientId: string, dto: CreateMoodLogDto) {
    this.logger.log(`Creating mood log for client ${clientId}`);

    const moodLog = await this.prisma.moodLog.create({
      data: {
        clientId,
        loggedAt: new Date(),
        moodScore: dto.mood,
        energyScore: dto.energy,
        anxietyScore: dto.anxiety,
        note: dto.note,
      },
    });

    return moodLog;
  }

  /**
   * Get mood log history for a client
   */
  async getMoodLogs(clientId: string, limit?: number) {
    this.logger.log(`Fetching mood logs for client ${clientId}`);

    const moodLogs = await this.prisma.moodLog.findMany({
      where: {
        clientId,
      },
      orderBy: {
        loggedAt: 'desc',
      },
      take: limit || 30, // Default to last 30 entries
    });

    return moodLogs;
  }
}
