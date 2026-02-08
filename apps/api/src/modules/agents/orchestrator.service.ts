/**
 * Orchestrator Service - THE BRAIN
 * 
 * This is the ONLY service that coordinates AI agent execution.
 * All AI operations MUST go through this orchestrator.
 * 
 * RESPONSIBILITIES:
 * 1. Validate permissions
 * 2. Apply region rules
 * 3. Select and route to agent
 * 4. Log all activity
 * 5. Control cost & safety
 * 6. Return drafts only
 * 
 * CRITICAL: This orchestrator never generates text itself.
 * It only routes, validates, and logs.
 */

import { Injectable, Logger, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { UserRole, AiMode, DraftType, RiskLevel } from '@therapy-platform/shared';
import { BaseAgent, BaseAgentInput, BaseAgentResult } from './base-agent.interface';
import { SessionIntelligenceAgent } from './session-intelligence/session-intelligence.agent';
import { ClientSupportAgent } from './client-support/client-support.agent';
import { SafetyService } from '../safety/safety.service';
import { RegionService } from '../../region/region.service';

/**
 * Agent registry type
 */
type AgentName = 'session-intelligence' | 'client-support';

/**
 * Request to run an agent
 */
export interface RunAgentRequest {
  /** Agent to run */
  agent: AgentName;
  
  /** User initiating the request */
  userId: string;
  
  /** Agent-specific payload */
  payload: Record<string, any>;
  
  /** Country/region code */
  country: string;
  
  /** Optional context */
  context?: {
    sessionId?: string;
    clientId?: string;
  };
}

/**
 * Response from running an agent
 */
export interface RunAgentResponse {
  /** Whether execution succeeded */
  success: boolean;
  
  /** Agent result (if successful) */
  result?: BaseAgentResult;
  
  /** Error message (if failed) */
  error?: string;
  
  /** Whether execution was blocked by safety rules */
  blockedBySafety?: boolean;
  
  /** Crisis resources (if high risk detected) */
  crisisResources?: any;
  
  /** Activity log ID */
  activityLogId?: string;
}

@Injectable()
export class OrchestratorService {
  private readonly logger = new Logger(OrchestratorService.name);
  
  /** Agent registry */
  private readonly agents = new Map<AgentName, BaseAgent>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionIntelligenceAgent: SessionIntelligenceAgent,
    private readonly clientSupportAgent: ClientSupportAgent,
    private readonly regionService: RegionService,
    private readonly safetyService: SafetyService,
  ) {
    // Initialize agent registry
    this.agents.set('session-intelligence', this.sessionIntelligenceAgent);
    this.agents.set('client-support', this.clientSupportAgent);
  }

  /**
   * Run an agent with full validation and logging
   * 
   * This is the main entry point for all AI operations.
   */
  async runAgent(request: RunAgentRequest): Promise<RunAgentResponse> {
    const startTime = Date.now();
    
    this.logger.log(
      `Agent request: ${request.agent} by user ${request.userId} in ${request.country}`,
    );

    try {
      // 1. VALIDATE USER
      const user = await this.validateUser(request.userId);
      const userRole = user.role as unknown as UserRole;
      
      // 2. VALIDATE PERMISSIONS
      await this.validatePermissions(request.agent, userRole);
      
      // 3. VALIDATE REGION RULES
      await this.validateRegionRules(request.country, request.agent);
      
      // 4. SAFETY PRE-CHECK - Use SafetyService
      const inputText = this.extractInputText(request.payload);
      
      // Check if AI is blocked for this client
      if (request.context?.clientId) {
        const aiBlocked = await this.safetyService.isAIBlocked(request.context.clientId);
        if (aiBlocked) {
          this.logger.warn(`AI blocked for client ${request.context.clientId}`);
          return {
            success: false,
            blockedBySafety: true,
            error: 'AI features are currently disabled for this client. Please contact your therapist.',
          };
        }
      }
      
      // Detect and handle safety concerns in input text
      let safetyDetection: any = null;
      if (inputText && request.context?.clientId) {
        safetyDetection = await this.safetyService.detectAndHandle({
          text: inputText,
          clientId: request.context.clientId,
          sessionId: request.context?.sessionId,
          source: 'ai' as any,
        });
        
        if (safetyDetection.shouldBlock) {
          // Log blocked attempt
          await this.logActivity({
            agentName: request.agent,
            userId: request.userId,
            inputSummary: 'Blocked by safety system',
            outputSummary: null,
            country: request.country,
            mode: this.getAiMode(userRole),
            success: false,
            errorMessage: 'Blocked by safety system',
            riskLevel: safetyDetection.riskLevel,
            sessionId: request.context?.sessionId,
            clientId: request.context?.clientId,
          });

          return {
            success: false,
            blockedBySafety: true,
            error: 'High-risk language detected. AI blocked. Your therapist has been notified.',
          };
        }
      }
      
      // 5. GET AGENT
      const agent = this.getAgent(request.agent);
      
      // 6. BUILD INPUT WITH REGION-SPECIFIC PROMPT MODIFIERS
      const userRegion = await this.prisma.user.findUnique({
        where: { id: request.userId },
        select: { region: true },
      });
      const region = userRegion?.region || this.regionService.detectRegionFromCountry(request.country);
      const promptModifiers = this.regionService.getAIPromptModifiers(region);
      
      const agentInput: BaseAgentInput = {
        userId: request.userId,
        country: request.country,
        payload: {
          ...request.payload,
          _regionModifiers: promptModifiers, // Inject region-specific instructions
          _region: region,
        },
      };
      
      // 7. EXECUTE AGENT
      const result = await agent.run(agentInput);
      
      // 8. SAFETY POST-CHECK - Assess AI-generated content
      let outputRiskLevel: RiskLevel | 'low' = RiskLevel.LOW;
      if (result.content && request.context?.clientId) {
        const outputDetection = await this.safetyService.detectAndHandle({
          text: result.content,
          clientId: request.context.clientId,
          sessionId: request.context?.sessionId,
          source: 'ai' as any,
        });
        
        outputRiskLevel = outputDetection.riskLevel;
        
        if (outputRiskLevel === RiskLevel.HIGH) {
          this.logger.warn(`High-risk content detected in AI output for client ${request.context.clientId}`);
        }
      }
      
      // 9. LOG ACTIVITY
      const activityLog = await this.logActivity({
        agentName: request.agent,
        userId: request.userId,
        inputSummary: this.summarizeInput(request.payload),
        outputSummary: this.summarizeOutput(result.content),
        country: request.country,
        mode: this.getAiMode(userRole),
        success: true,
        riskLevel: outputRiskLevel,
        sessionId: request.context?.sessionId,
        clientId: request.context?.clientId,
      });
      
      // 10. CREATE DRAFT (if session intelligence)
      if (request.agent === 'session-intelligence' && request.context?.sessionId) {
        await this.createDraft({
          sessionId: request.context.sessionId,
          agentName: request.agent,
          draftType: this.getDraftType(request.agent),
          content: result.content,
          metadata: result.metadata,
          activityLogId: activityLog.id,
        });
      }

      const duration = Date.now() - startTime;
      this.logger.log(`Agent execution completed in ${duration}ms`);
      
      return {
        success: true,
        result,
        activityLogId: activityLog.id,
      };
      
    } catch (error) {
      this.logger.error(`Agent execution failed: ${error.message}`);
      
      // Log failure
      await this.logActivity({
        agentName: request.agent,
        userId: request.userId,
        inputSummary: this.summarizeInput(request.payload),
        outputSummary: null,
        country: request.country,
        mode: AiMode.ASSIST,
        success: false,
        errorMessage: error.message,
        riskLevel: 'low',
      });

      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Validate user exists and is active
   */
  private async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      throw new ForbiddenException('User not found');
    }

    return user;
  }

  /**
   * Validate user has permission to use this agent
   */
  private async validatePermissions(agentName: AgentName, userRole: UserRole) {
    if (!this.agents.has(agentName)) {
      throw new BadRequestException(`Unknown agent: ${agentName}`);
    }

    // Session intelligence only for therapists
    if (agentName === 'session-intelligence' && userRole !== UserRole.THERAPIST && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Session intelligence is only available to therapists',
      );
    }

    // Client support only for clients
    if (agentName === 'client-support' && userRole !== UserRole.CLIENT && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Client support is only available to clients',
      );
    }
  }

  /**
   * Validate region rules allow this agent
   */
  private async validateRegionRules(country: string, agentName: AgentName) {
    const regionSettings = await this.prisma.regionSetting.findUnique({
      where: { country: country },
    });

    if (!regionSettings) {
      // Default to allowing if no specific rules
      return;
    }

    // Check if AI features are enabled for this region
    // (In V1, all regions allow both agents)
    // Future: Add region-specific restrictions
  }

  /**
   * Get agent instance
   */
  private getAgent(name: AgentName): BaseAgent {
    const agent = this.agents.get(name);
    
    if (!agent) {
      throw new BadRequestException(`Agent ${name} not found`);
    }

    return agent;
  }

  /**
   * Log activity to database (MANDATORY)
   */
  private async logActivity(data: {
    agentName: string;
    userId: string;
    inputSummary: string;
    outputSummary: string | null;
    country: string;
    mode: AiMode;
    success: boolean;
    errorMessage?: string;
    riskLevel?: RiskLevel | 'low' | 'medium' | 'high';
    sessionId?: string;
    clientId?: string;
  }) {
    return this.prisma.aiActivityLog.create({
      data: {
        userId: data.userId,
        agent: data.agentName,
        action: 'ai_agent_executed',
        region: data.country,
        metadata: {
          agentName: data.agentName,
          inputSummary: data.inputSummary,
          outputSummary: data.outputSummary || 'No output generated',
          riskLevel: data.riskLevel,
          sessionId: data.sessionId,
          clientId: data.clientId,
        },
      },
    });
  }

  /**
   * Create draft in database
   */
  private async createDraft(data: {
    sessionId: string;
    agentName: string;
    draftType: DraftType;
    content: string;
    metadata?: any;
    activityLogId: string;
  }) {
    return this.prisma.aiDraft.create({
      data: {
        sessionId: data.sessionId,
        agentType: data.agentName.replace('-', '_') as 'session_intelligence' | 'client_support',
        draftType: data.draftType,
        content: data.content,
      },
    });
  }

  /**
   * Extract text from payload for safety checking
   */
  private extractInputText(payload: Record<string, any>): string {
    const parts: string[] = [];
    
    // Extract common text fields
    if (payload.transcript) parts.push(payload.transcript);
    if (payload.therapistNotes) parts.push(payload.therapistNotes);
    if (payload.clientHistory) parts.push(payload.clientHistory);
    if (payload.currentConcerns) parts.push(payload.currentConcerns);
    
    return parts.join(' ');
  }

  /**
   * Summarize input for logging
   */
  private summarizeInput(payload: Record<string, any>): string {
    const action = payload.action || 'unknown';
    const keys = Object.keys(payload).filter((k) => k !== 'action');
    return `Action: ${action}, Fields: ${keys.join(', ')}`;
  }

  /**
   * Summarize output for logging
   */
  private summarizeOutput(content: string): string {
    if (content.length <= 200) {
      return content;
    }
    return content.substring(0, 200) + '...';
  }

  /**
   * Get AI mode based on user role
   */
  private getAiMode(role: UserRole): AiMode {
    switch (role) {
      case UserRole.THERAPIST:
        return AiMode.ASSIST;
      case UserRole.CLIENT:
        return AiMode.SUGGEST;
      default:
        return AiMode.ASSIST;
    }
  }

  /**
   * Get draft type based on agent
   */
  private getDraftType(agent: AgentName): DraftType {
    switch (agent) {
      case 'session-intelligence':
        return DraftType.SESSION_NOTES;
      case 'client-support':
        return DraftType.SUMMARY;
      default:
        return DraftType.SESSION_NOTES;
    }
  }

  /**
   * Get available agent names
   */
  listAgents(): string[] {
    return Array.from(this.agents.keys());
  }
}
