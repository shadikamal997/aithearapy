import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { RecordingService } from './recording.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@Controller('recordings')
export class RecordingController {
  constructor(private readonly service: RecordingService) {}

  /**
   * Get signed URL for recording access
   * 
   * SECURITY:
   * - Requires authentication
   * - Validates user access (therapist/patient)
   * - Returns time-limited signed URL
   * - Logs access attempt
   * 
   * @param id Recording ID
   * @param req Request with authenticated user
   */
  @Get(':id/access')
  @UseGuards(JwtAuthGuard)
  async getAccess(@Param('id') id: string, @Request() req) {
    const userId = req.user.id;
    return this.service.getSignedUrl({ recordingId: id, userId }, userId);
  }
}
