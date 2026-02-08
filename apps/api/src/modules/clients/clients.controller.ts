import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Logger,
  HttpCode,
  HttpStatus,
  Req,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ClientsService } from './clients.service';
import { CreateMoodLogDto, MoodLogResponseDto } from './dto/mood-log.dto';

/**
 * Clients Controller
 * Handles client engagement endpoints like mood logging
 */
@Controller()
export class ClientsController {
  private readonly logger = new Logger(ClientsController.name);

  constructor(private readonly clientsService: ClientsService) {}

  /**
   * Create mood log
   * POST /mood-logs
   * 
   * Allows clients to track their daily mood, energy, and anxiety levels
   */
  @Post('mood-logs')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async createMoodLog(
    @Body() dto: CreateMoodLogDto,
    @Req() request: any,
  ): Promise<MoodLogResponseDto> {
    // Extract clientId from JWT
    const clientId = request.user?.id;
    
    if (!clientId) {
      this.logger.error('Client ID not found in JWT');
      throw new Error('Authentication required');
    }

    this.logger.log(`Creating mood log for client ${clientId}`);

    const moodLog = await this.clientsService.createMoodLog(clientId, dto);

    return {
      id: moodLog.id,
      date: moodLog.loggedAt.toISOString().split('T')[0], // YYYY-MM-DD format
      mood: moodLog.moodScore,
      energy: moodLog.energyScore,
      anxiety: moodLog.anxietyScore,
      note: moodLog.note || undefined,
      createdAt: moodLog.loggedAt.toISOString(),
    };
  }

  /**
   * Fetch mood log history
   * GET /clients/:id/mood-logs
   * 
   * Returns mood log history for a client
   */
  @Get('clients/:id/mood-logs')
  @HttpCode(HttpStatus.OK)
  async getMoodLogs(
    @Param('id') clientId: string,
    @Query('limit') limit?: string,
  ): Promise<MoodLogResponseDto[]> {
    this.logger.log(`Fetching mood logs for client ${clientId}`);

    const moodLogs = await this.clientsService.getMoodLogs(
      clientId,
      limit ? parseInt(limit, 10) : undefined,
    );

    return moodLogs.map((log) => ({
      id: log.id,
      date: log.loggedAt.toISOString().split('T')[0],
      mood: log.moodScore,
      energy: log.energyScore,
      anxiety: log.anxietyScore,
      note: log.note || undefined,
      createdAt: log.loggedAt.toISOString(),
    }));
  }
}
