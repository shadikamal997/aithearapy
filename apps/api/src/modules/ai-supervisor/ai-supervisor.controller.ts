/**
 * STEP 15: AI Supervisor Controller
 * 
 * REST endpoints for AI operations
 */

import { Controller, Post, Get, Body, Request, Param } from '@nestjs/common';
import { AISupervisorService } from './ai-supervisor.service';
import type { AIRequest } from './ai.types';

@Controller('ai')
export class AISupervisorController {
  constructor(private readonly aiSupervisor: AISupervisorService) {}

  /**
   * Main AI request endpoint
   * 
   * All AI operations go through this single entry point
   * Supervisor validates, routes, and logs
   */
  @Post('request')
  // @UseGuards(JwtAuthGuard) // TODO: Add auth
  async executeAIRequest(@Body() request: AIRequest, @Request() req: any) {
    // TODO: Get userId from JWT
    const userId = req.user?.id || request.userId;
    request.userId = userId;

    return this.aiSupervisor.executeRequest(request);
  }

  /**
   * Health check
   * 
   * Platform works even if AI is offline
   */
  @Get('health')
  async healthCheck() {
    return this.aiSupervisor.healthCheck();
  }

  /**
   * Get AI capabilities (what agents are available)
   */
  @Get('capabilities')
  async getCapabilities() {
    return {
      agents: [
        {
          type: 'scheduling',
          description: 'Suggests appointment times based on availability',
          requiresRole: ['therapist', 'patient'],
        },
        {
          type: 'preparation',
          description: 'Creates session briefing from past notes',
          requiresRole: ['therapist'],
        },
        {
          type: 'clinical_notes',
          description: 'Drafts post-session clinical notes',
          requiresRole: ['therapist'],
        },
        {
          type: 'discovery',
          description: 'Suggests therapists based on criteria',
          requiresRole: ['patient'],
        },
      ],
      restrictions: [
        'AI cannot join live sessions',
        'AI cannot access recordings',
        'AI cannot access audio/video streams',
        'All AI outputs are drafts requiring approval',
      ],
    };
  }
}
