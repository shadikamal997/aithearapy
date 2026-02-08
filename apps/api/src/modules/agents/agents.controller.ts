/**
 * Agents Controller
 * 
 * This controller exposes endpoints for AI agent operations.
 * All requests are routed through the OrchestratorService.
 */

import { Controller, Post, Body, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';
import type { RunAgentRequest } from './orchestrator.service';

@Controller('agents')
export class AgentsController {
  private readonly logger = new Logger(AgentsController.name);

  constructor(private readonly orchestrator: OrchestratorService) {}

  /**
   * Run an AI agent
   * POST /agents/run
   * 
   * Example request body:
   * {
   *   "agent": "session-intelligence",
   *   "userId": "user-id",
   *   "country": "US",
   *   "payload": {
   *     "action": "session-summary",
   *     "transcript": "...",
   *     "sessionDuration": 60,
   *     "sessionType": "individual"
   *   },
   *   "context": {
   *     "sessionId": "session-id"
   *   }
   * }
   */
  @Post('run')
  @HttpCode(HttpStatus.OK)
  async runAgent(@Body() request: RunAgentRequest) {
    this.logger.log(`Agent run request: ${request.agent}`);
    return this.orchestrator.runAgent(request);
  }

  /**
   * List available agents
   * POST /agents/list
   */
  @Post('list')
  @HttpCode(HttpStatus.OK)
  async listAgents() {
    return {
      agents: this.orchestrator.listAgents(),
    };
  }

  /**
   * Get agent info
   * POST /agents/info
   */
  @Post('info')
  @HttpCode(HttpStatus.OK)
  async getAgentInfo(@Body() body: { agent: string }) {
    const availableAgents = this.orchestrator.listAgents();
    
    if (!availableAgents.includes(body.agent)) {
      return {
        error: 'Agent not found',
      };
    }

    return { 
      agent: body.agent,
      available: true 
    };
  }
}
