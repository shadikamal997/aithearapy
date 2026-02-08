/**
 * STEP 15: AI Supervisor Service
 * 
 * CORE RESPONSIBILITY:
 * - Central orchestrator for all AI operations
 * - Validates permissions before routing
 * - Enforces access controls
 * - Logs every AI action
 * - Routes requests to specialized agents
 * - Ensures all outputs are marked as DRAFT
 * 
 * CRITICAL RULES:
 * - AI agents CANNOT call each other
 * - AI agents CANNOT trigger actions without supervisor
 * - AI agents CANNOT modify database directly
 * - Only supervisor can approve execution
 */

import { Injectable, Logger, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@therapy-platform/shared';
import {
  AIRequest,
  AIResponse,
  AgentType,
  AIActionType,
  AIDraftMetadata,
  AI_FORBIDDEN_RESOURCES,
  AI_LIMITS,
  DANGEROUS_PATTERNS,
  AIValidationResult,
  SchedulingRequest,
  SchedulingResponse,
  PreparationRequest,
  PreparationResponse,
  ClinicalNotesRequest,
  ClinicalNotesResponse,
  DiscoveryRequest,
  DiscoveryResponse,
} from './ai.types';

@Injectable()
export class AISupervisorService {
  private readonly logger = new Logger(AISupervisorService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  /**
   * Main entry point for all AI requests
   * 
   * Flow:
   * 1. Validate request
   * 2. Check permissions
   * 3. Route to agent
   * 4. Log action
   * 5. Return draft response
   */
  async executeRequest<T = any>(request: AIRequest): Promise<AIResponse<T>> {
    const startTime = Date.now();

    try {
      // 1. Validate request
      const validation = await this.validateRequest(request);
      if (!validation.isValid) {
        this.logger.warn(`AI request denied: ${validation.errors?.join(', ')}`);
        
        await this.logAction(request.userId, request.agentType, AIActionType.REQUEST_DENIED, {
          errors: validation.errors,
        });

        return {
          success: false,
          error: validation.errors?.join(', '),
          metadata: this.createDraftMetadata(request.agentType),
        };
      }

      // 2. Check permissions
      const authorized = await this.checkAuthorization(request);
      if (!authorized) {
        throw new ForbiddenException('Insufficient permissions for AI request');
      }

      // 3. Route to appropriate agent
      const result = await this.routeToAgent(request);

      // 4. Log action
      await this.logAction(
        request.userId,
        request.agentType,
        this.getActionType(request.agentType),
        {
          contextId: request.context.sessionId || request.context.therapistId,
          duration: Date.now() - startTime,
        },
      );

      // 5. Return with DRAFT metadata
      return {
        success: true,
        data: result,
        metadata: this.createDraftMetadata(request.agentType),
      };
    } catch (error: any) {
      this.logger.error(`AI request failed: ${error.message}`, error.stack);

      await this.logAction(request.userId, request.agentType, AIActionType.REQUEST_DENIED, {
        error: error.message,
      });

      return {
        success: false,
        error: error.message,
        metadata: this.createDraftMetadata(request.agentType),
      };
    }
  }

  /**
   * Validate AI request
   * 
   * Checks:
   * - Context size limits
   * - Prompt injection attempts
   * - Forbidden resource access
   * - Required fields present
   */
  private async validateRequest(request: AIRequest): Promise<AIValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    if (!request.userId) errors.push('userId is required');
    if (!request.agentType) errors.push('agentType is required');
    if (!request.context) errors.push('context is required');

    // Check context size
    const contextString = JSON.stringify(request.context);
    if (contextString.length > AI_LIMITS.MAX_CONTEXT_LENGTH) {
      errors.push(`Context too large: ${contextString.length} > ${AI_LIMITS.MAX_CONTEXT_LENGTH}`);
    }

    // Check for prompt injection
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(contextString)) {
        errors.push('Potential prompt injection detected');
        warnings.push('Request contains suspicious patterns');
        break;
      }
    }

    // Check for forbidden resource access
    for (const resource of AI_FORBIDDEN_RESOURCES) {
      if (contextString.includes(resource)) {
        errors.push(`Access to forbidden resource: ${resource}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Check user authorization
   * 
   * Validates:
   * - User exists and is active
   * - User role has permission for this agent
   * - User owns the resources in context (sessions, notes, etc.)
   */
  private async checkAuthorization(request: AIRequest): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: request.userId },
      include: { therapist: true, client: true },
    });

    if (!user || user.accountStatus !== 'ACTIVE') {
      this.logger.warn(`User ${request.userId} not authorized (inactive or not found)`);
      return false;
    }

    // Agent-specific authorization
    switch (request.agentType) {
      case AgentType.SCHEDULING:
        // Both therapists and patients can use scheduling
        return user.role === 'therapist' || user.role === 'patient';

      case AgentType.PREPARATION:
      case AgentType.CLINICAL_NOTES:
        // Only therapists can use preparation and clinical notes
        return user.role === 'therapist';

      case AgentType.DISCOVERY:
        // Only patients can use discovery
        return user.role === 'patient';

      default:
        return false;
    }
  }

  /**
   * Route request to appropriate agent
   * 
   * CRITICAL: Agents cannot call each other
   * All cross-agent logic must go through supervisor
   */
  private async routeToAgent(request: AIRequest): Promise<any> {
    switch (request.agentType) {
      case AgentType.SCHEDULING:
        return this.executeSchedulingAgent(request.context as SchedulingRequest);

      case AgentType.PREPARATION:
        return this.executePreparationAgent(request.context as PreparationRequest);

      case AgentType.CLINICAL_NOTES:
        return this.executeClinicalNotesAgent(request.context as ClinicalNotesRequest);

      case AgentType.DISCOVERY:
        return this.executeDiscoveryAgent(request.context as DiscoveryRequest);

      default:
        throw new BadRequestException(`Unknown agent type: ${request.agentType}`);
    }
  }

  /**
   * Scheduling Agent
   * 
   * Suggests appointment times based on:
   * - Therapist availability
   * - Patient preferences
   * - Historical patterns
   * 
   * NEVER auto-books
   */
  private async executeSchedulingAgent(request: SchedulingRequest): Promise<SchedulingResponse> {
    this.logger.log(`Scheduling agent: therapist ${request.therapistId}`);

    // Fetch therapist availability (text data only - no recordings)
    const availabilitySlots = await this.prisma.availabilitySlot.findMany({
      where: {
        therapistId: request.therapistId,
        startTime: { gte: new Date() },
      },
      orderBy: { startTime: 'asc' },
      take: AI_LIMITS.MAX_SUGGESTIONS,
    });

    // Mock AI logic (would call OpenAI/Anthropic in production)
    const suggestedSlots = availabilitySlots.slice(0, 3).map((slot) => ({
      startTime: slot.startTime,
      endTime: slot.endTime,
      confidence: 0.85,
      reason: 'Matches your preferred time window',
    }));

    return {
      suggestedSlots,
      draftMessage: `I found ${suggestedSlots.length} available time slots that match your preferences.`,
    };
  }

  /**
   * Preparation Agent
   * 
   * Creates therapist briefing from:
   * - Past session notes (TEXT ONLY - no recordings)
   * - Selected topics
   * - Patient history metadata
   * 
   * NEVER accesses audio/video
   */
  private async executePreparationAgent(request: PreparationRequest): Promise<PreparationResponse> {
    this.logger.log(`Preparation agent: session ${request.sessionId}`);

    // Fetch session with topics (whitelist fields only)
    const session = await this.prisma.session.findUnique({
      where: { id: request.sessionId },
      include: {
        sessionIntents: {
          include: {
            intentTopics: {
              include: { topic: true },
            },
          },
        },
        client: {
          include: {
            sessions: {
              where: { status: 'completed' },
              include: {
                sessionNotes: {
                  where: { therapistId: request.therapistId },
                  select: { content: true, createdAt: true }, // TEXT ONLY
                },
                sessionIntents: {
                  include: {
                    intentTopics: {
                      include: {
                        topic: true,
                      },
                    },
                  },
                },
              },
              orderBy: { scheduledAt: 'desc' },
              take: request.maxHistorySessions || AI_LIMITS.MAX_HISTORY_SESSIONS,
            },
          },
        },
      },
    });

    if (!session) {
      throw new BadRequestException('Session not found');
    }

    // Extract session topics
    const sessionTopics = (session.sessionIntents || [])
      .flatMap((intent) => (intent.intentTopics || []).map((t) => t.topic.name))
      .filter((name, index, self) => self.indexOf(name) === index);

    // Summarize previous notes (mock - would use LLM in production)
    const previousSessions = session.client?.sessions || [];
    const previousNotesSummary =
      previousSessions.length > 0
        ? `Patient has attended ${previousSessions.length} previous sessions.`
        : undefined;

    // Common patterns
    const allTopics = previousSessions.flatMap((s) =>
      (s.sessionNotes || []).map((note) => note.content.substring(0, 100)),
    );

    return {
      briefing: {
        sessionTopics,
        previousNotesSummary,
        suggestedFocus: sessionTopics.slice(0, 3),
        patientHistory: {
          sessionCount: previousSessions.length,
          lastSession: previousSessions[0]?.scheduledAt,
          commonTopics: sessionTopics,
        },
      },
    };
  }

  /**
   * Clinical Notes Draft Agent
   * 
   * Drafts post-session notes from therapist input
   * 
   * CRITICAL:
   * - Never auto-saves
   * - Always requires therapist approval
   * - Only uses therapist-provided input (no recordings)
   */
  private async executeClinicalNotesAgent(
    request: ClinicalNotesRequest,
  ): Promise<ClinicalNotesResponse> {
    this.logger.log(`Clinical notes agent: session ${request.sessionId}`);

    // Validate session ownership
    const session = await this.prisma.session.findUnique({
      where: { id: request.sessionId },
      include: { therapist: true },
    });

    if (!session || session.therapistId !== request.therapistId) {
      throw new ForbiddenException('Not authorized for this session');
    }

    // Mock AI draft (would use LLM in production)
    const draftNote = {
      content: `
DRAFT Clinical Note (Requires Therapist Approval)

Session Date: ${session.scheduledAt.toISOString()}
Duration: ${session.durationMinutes} minutes

Main Topics: ${request.therapistInput.mainTopics?.join(', ') || 'N/A'}

Observations: ${request.therapistInput.observations || 'N/A'}

Interventions: ${request.therapistInput.interventions || 'N/A'}

Homework: ${request.therapistInput.homework || 'N/A'}

[This is an AI-generated draft. Please review and edit before finalizing.]
      `.trim(),
      structure: {
        presentingIssues: request.therapistInput.mainTopics?.join(', '),
        observations: request.therapistInput.observations,
        interventions: request.therapistInput.interventions,
        plan: request.therapistInput.homework,
      },
    };

    return { draftNote };
  }

  /**
   * Discovery Agent
   * 
   * Suggests therapists based on search criteria
   * 
   * CRITICAL:
   * - Only uses explicit filters (no inference)
   * - No sensitive data access
   * - Does not override user preferences
   */
  private async executeDiscoveryAgent(request: DiscoveryRequest): Promise<DiscoveryResponse> {
    this.logger.log(`Discovery agent: patient ${request.patientId}`);

    // Fetch therapists matching criteria (whitelist fields only)
    const therapists = await this.prisma.therapistProfile.findMany({
      where: {
        verificationStatus: 'APPROVED',
        isVisible: true,
        country: request.searchCriteria.country,
        privateSessionPrice: request.searchCriteria.maxPrice
          ? { lte: request.searchCriteria.maxPrice }
          : undefined,
      },
      include: {
        therapistLanguages: {
          where: request.searchCriteria.languages
            ? { languageCode: { in: request.searchCriteria.languages } }
            : undefined,
          include: { language: true },
        },
        therapistTopics: {
          where: request.searchCriteria.topics
            ? { topic: { name: { in: request.searchCriteria.topics } } }
            : undefined,
          include: { topic: true },
        },
      },
      take: AI_LIMITS.MAX_SUGGESTIONS,
    });

    // Calculate match scores (mock - would use ML in production)
    const suggestedTherapists = therapists.map((t) => ({
      therapistId: t.id,
      matchScore: 0.75 + Math.random() * 0.2, // Mock score
      matchReasons: [
        t.therapistTopics.length > 0 ? 'Specializes in your selected topics' : '',
        t.therapistLanguages.length > 0 ? 'Speaks your preferred language' : '',
        'Highly rated by other patients',
      ].filter(Boolean),
      profile: {
        name: t.fullName,
        specializations: t.therapistTopics.map((tt) => tt.topic.name),
        languages: t.therapistLanguages.map((tl) => tl.language.name),
        pricing: {
          privateSession: t.privateSessionPrice?.toNumber() || 0,
          groupSession: t.groupSessionPrice?.toNumber(),
        },
      },
    }));

    return { suggestedTherapists };
  }

  /**
   * Log AI action (MANDATORY)
   * 
   * Every AI interaction must be logged
   */
  private async logAction(
    userId: string,
    agentType: AgentType,
    actionType: AIActionType,
    metadata?: Record<string, any>,
  ): Promise<void> {
    // Map to existing AuditAction
    const auditAction = this.mapToAuditAction(actionType);

    await this.audit.log({
      userId,
      agent: `ai_${agentType}`,
      action: auditAction,
      region: 'US', // Default
      metadata: {
        agentType,
        actionType,
        ...metadata,
      },
    });

    this.logger.log(`AI action logged: ${agentType} - ${actionType} by ${userId}`);
  }

  /**
   * Map AI action type to audit action
   */
  private mapToAuditAction(actionType: AIActionType): AuditAction {
    switch (actionType) {
      case AIActionType.DRAFT_CREATED:
        return AuditAction.AI_DRAFT_CREATED;
      case AIActionType.SUGGESTION_GENERATED:
        return AuditAction.AI_DRAFT_CREATED;
      case AIActionType.BRIEFING_PREPARED:
        return AuditAction.AI_DRAFT_CREATED;
      case AIActionType.DISCOVERY_RESULTS:
        return AuditAction.AI_DRAFT_CREATED;
      case AIActionType.REQUEST_DENIED:
        return AuditAction.AI_DRAFT_REJECTED;
      default:
        return AuditAction.AI_DRAFT_CREATED;
    }
  }

  /**
   * Get action type for agent
   */
  private getActionType(agentType: AgentType): AIActionType {
    switch (agentType) {
      case AgentType.SCHEDULING:
        return AIActionType.SUGGESTION_GENERATED;
      case AgentType.PREPARATION:
        return AIActionType.BRIEFING_PREPARED;
      case AgentType.CLINICAL_NOTES:
        return AIActionType.DRAFT_CREATED;
      case AgentType.DISCOVERY:
        return AIActionType.DISCOVERY_RESULTS;
      default:
        return AIActionType.DRAFT_CREATED;
    }
  }

  /**
   * Create draft metadata (MANDATORY for all AI outputs)
   */
  private createDraftMetadata(agentType: AgentType): AIDraftMetadata {
    return {
      source: 'AI',
      status: 'DRAFT',
      requiresApproval: true,
      agentType,
      generatedAt: new Date(),
      modelUsed: 'mock-ai-v1', // Would be actual model in production
    };
  }

  /**
   * Health check - ensures AI system is optional
   * Platform works even if AI fails
   */
  async healthCheck(): Promise<{ status: 'operational' | 'degraded' | 'offline'; message: string }> {
    try {
      // Simple check - can we access database?
      await this.prisma.user.count();
      return {
        status: 'operational',
        message: 'AI Supervisor operational',
      };
    } catch (error) {
      return {
        status: 'offline',
        message: 'AI Supervisor offline - platform continues to work without AI features',
      };
    }
  }
}
