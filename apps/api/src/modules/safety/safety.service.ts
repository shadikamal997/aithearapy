/**
 * Safety Service
 * 
 * CORE PRINCIPLE: AI detects → Humans decide → System supports
 * 
 * RESPONSIBILITIES:
 * - Detect safety concerns in text
 * - Create safety flags
 * - Notify therapists
 * - Block AI when necessary
 * - Support therapist decisions
 * 
 * NEVER:
 * - Autonomous emergency actions
 * - Direct client messaging
 * - External escalation
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RiskLevel, FlagSource, AuditAction } from '@therapy-platform/shared';
import { assessRisk, shouldBlockAI, getTherapistGuidance } from './safety.rules';

@Injectable()
export class SafetyService {
  private readonly logger = new Logger(SafetyService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  /**
   * Detect and handle safety concerns in text
   * 
   * CRITICAL: This is called before AI processes text
   * Returns whether AI should proceed
   */
  async detectAndHandle(params: {
    text: string;
    clientId: string;
    sessionId?: string;
    source: FlagSource;
  }): Promise<{
    shouldBlock: boolean;
    riskLevel: RiskLevel;
    flagId?: string;
  }> {
    const detection = assessRisk(params.text);

    this.logger.log(
      `Risk detected: ${detection.level} (confidence: ${detection.confidence})`,
    );

    // If risk detected, create flag
    if (detection.level !== RiskLevel.LOW) {
      const flag = await this.createFlag({
        clientId: params.clientId,
        level: detection.level,
        source: params.source,
        note: `Detected patterns: ${detection.matchedPatterns.join(', ')}`,
        sessionId: params.sessionId,
      });

      // If HIGH risk, block AI immediately
      if (detection.level === RiskLevel.HIGH) {
        await this.blockAIForClient(params.clientId);
        await this.notifyTherapist(params.clientId, detection.level);
      }

      // If MEDIUM risk, notify but don't block
      if (detection.level === RiskLevel.MEDIUM) {
        await this.notifyTherapist(params.clientId, detection.level);
      }

      return {
        shouldBlock: shouldBlockAI(detection.level),
        riskLevel: detection.level,
        flagId: flag.id,
      };
    }

    return {
      shouldBlock: false,
      riskLevel: RiskLevel.LOW,
    };
  }

  /**
   * Create safety flag
   */
  async createFlag(data: {
    clientId: string;
    level: RiskLevel;
    source: FlagSource;
    note?: string;
    sessionId?: string;
  }) {
    const client = await this.prisma.client.findUnique({
      where: { id: data.clientId },
      include: {
        therapist: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    const flag = await this.prisma.safetyFlag.create({
      data: {
        clientId: data.clientId,
        level: data.level as any,
        source: data.source as any,
        note: data.note || '',
      },
    });

    // Audit log: Safety flag raised
    await this.audit.log({
      userId: client.therapistId,
      action: AuditAction.SAFETY_FLAG_RAISED,
      agent: data.source === FlagSource.AI ? 'safety-detector' : 'human',
      region: client.therapist.user.country || 'unknown',
      metadata: {
        flagId: flag.id,
        clientId: data.clientId,
        level: data.level,
        source: data.source,
        sessionId: data.sessionId,
      },
    });

    this.logger.warn(
      `Safety flag created: ${flag.id} (${data.level}) for client ${data.clientId}`,
    );

    return flag;
  }

  /**
   * Block AI for client (HIGH risk only)
   * TODO: Implement after Prisma types are fixed
   */
  private async blockAIForClient(clientId: string) {
    // await this.prisma.client.update({
    //   where: { id: clientId },
    //   data: {
    //     aiBlocked: true,
    //     aiBlockedAt: new Date(),
    //   },
    // });

    this.logger.warn(`[TODO] AI should be blocked for client ${clientId} due to HIGH risk`);
  }

  /**
   * Notify therapist about safety concern
   */
  private async notifyTherapist(clientId: string, level: RiskLevel) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client) return;

    const guidance = getTherapistGuidance(level);

    // TODO: Implement notification system
    // For now, just log it
    this.logger.warn(
      `[NOTIFICATION] Therapist ${client.therapistId} should be notified about ${level} risk for client ${clientId}`,
    );
    this.logger.warn(`[GUIDANCE] ${guidance}`);

    // Future: Create in-app notification
    // await this.prisma.notification.create({
    //   data: {
    //     userId: client.therapistId,
    //     type: level === RiskLevel.HIGH ? 'SAFETY_ALERT' : 'SAFETY_REVIEW',
    //     message: guidance,
    //     metadata: { clientId, level },
    //   },
    // });
  }

  /**
   * Get safety flags for client
   */
  async getClientFlags(clientId: string, therapistId: string) {
    // Verify therapist owns this client
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client || client.therapistId !== therapistId) {
      throw new ForbiddenException('Not your client');
    }

    return this.prisma.safetyFlag.findMany({
      where: { clientId },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    });
  }

  /**
   * Get all active safety flags for therapist
   */
  async getTherapistFlags(therapistId: string, level?: RiskLevel) {
    const where: any = {
      client: {
        therapistId,
      },
    };

    if (level) {
      where.level = level;
    }

    return this.prisma.safetyFlag.findMany({
      where,
      include: {
        client: {
          include: {
            user: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 100,
    });
  }

  /**
   * Resolve safety flag (therapist manual override)
   * 
   * CRITICAL: Therapist decides when it's safe to resume
   */
  async resolveFlag(
    flagId: string,
    therapistId: string,
    resolution: {
      resumeAI: boolean;
      notes?: string;
    },
  ) {
    const flag = await this.prisma.safetyFlag.findUnique({
      where: { id: flagId },
      include: {
        client: {
          include: {
            therapist: {
              include: {
                user: {
                  select: {
                    country: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!flag) {
      throw new NotFoundException('Safety flag not found');
    }

    if (flag.client.therapistId !== therapistId) {
      throw new ForbiddenException('Not your client');
    }

    // Update flag with resolution
    await this.prisma.safetyFlag.update({
      where: { id: flagId },
      data: {
        note: flag.note + `\n\nResolved by therapist: ${resolution.notes || 'No notes'}`,
      },
    });

    // If therapist approves, unblock AI
    // TODO: Implement after Prisma types are fixed
    if (resolution.resumeAI) {
      // await this.prisma.client.update({
      //   where: { id: flag.clientId },
      //   data: {
      //     aiBlocked: false,
      //     aiBlockedAt: null,
      //   },
      // });

      this.logger.log(
        `[TODO] AI should be unblocked for client ${flag.clientId} by therapist ${therapistId}`,
      );
    }

    // Audit log: Flag resolved
    await this.audit.log({
      userId: therapistId,
      action: 'safety_flag_resolved' as any, // Add to AuditAction enum if needed
      agent: 'human',
      region: flag.client.therapist?.user?.country || 'unknown',
      metadata: {
        flagId,
        clientId: flag.clientId,
        level: flag.level,
        resumeAI: resolution.resumeAI,
        notes: resolution.notes,
      },
    });

    return { success: true, message: 'Safety flag resolved' };
  }

  /**
   * Check if AI is blocked for client
   * 
   * Called by orchestrator before processing
   * TODO: Implement after Prisma types are fixed
   */
  async isAIBlocked(clientId: string): Promise<boolean> {
    // const client = await this.prisma.client.findUnique({
    //   where: { id: clientId },
    //   select: { aiBlocked: true },
    // });
    // return client?.aiBlocked || false;
    
    return false; // Temporary: AI never blocked during MVP
  }
}
