/**
 * Audit Service
 * 
 * COMPLIANCE LAYER - Centralized audit logging for all AI and sensitive actions.
 * 
 * CRITICAL GUARANTEES:
 * - Every AI action is logged
 * - Every sensitive human action is logged
 * - Logs are immutable (write-only)
 * - Region-aware for GDPR/HIPAA
 * - Supports incident reconstruction
 */

import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditAction } from '@therapy-platform/shared';
import { AuditQueryDto } from './dto/audit-query.dto';

interface LogParams {
  userId: string;
  action: AuditAction;
  agent?: string;
  region: string;
  metadata?: Record<string, any>;
}

interface FindLogsUser {
  id: string;
  role: string;
  country: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Log an audit event
   * 
   * COMPLIANCE: This creates an immutable audit record.
   * All AI actions and sensitive human actions MUST call this.
   */
  async log(params: LogParams) {
    try {
      const log = await this.prisma.aiActivityLog.create({
        data: {
          userId: params.userId,
          agent: params.agent ?? 'human',
          action: params.action,
          region: params.region,
          metadata: params.metadata as any,
        },
      });

      this.logger.log(
        `Audit: ${params.action} by ${params.userId} (agent: ${params.agent ?? 'human'}, region: ${params.region})`,
      );

      return log;
    } catch (error) {
      // CRITICAL: Audit logging failure should not break the main flow
      // but we MUST log it for compliance investigation
      this.logger.error(
        `Failed to log audit event: ${params.action}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Find audit logs with access control
   * 
   * ACCESS RULES:
   * - Therapist: Only their own logs
   * - Admin: System-wide access
   * - Client: Not allowed (privacy protection)
   */
  async findLogs(user: FindLogsUser, query: AuditQueryDto) {
    // Build where clause based on user role
    const where: any = {};

    // Access control: Therapists can only see their own logs
    if (user.role === 'therapist') {
      where.userId = user.id;
    } else if (user.role === 'admin') {
      // Admin can filter by userId or see all
      if (query.userId) {
        where.userId = query.userId;
      }
    } else {
      // Clients and other roles cannot access audit logs
      throw new ForbiddenException('Access denied to audit logs');
    }

    // Apply filters
    if (query.action) {
      where.action = query.action;
    }

    if (query.agent) {
      where.agent = query.agent;
    }

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) {
        where.createdAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        where.createdAt.lte = new Date(query.endDate);
      }
    }

    // Execute query
    const [logs, total] = await Promise.all([
      this.prisma.aiActivityLog.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        take: query.limit ?? 100,
        skip: query.offset ?? 0,
      }),
      this.prisma.aiActivityLog.count({ where }),
    ]);

    return {
      logs,
      total,
      limit: query.limit ?? 100,
      offset: query.offset ?? 0,
    };
  }

  /**
   * Get audit statistics for a user
   * 
   * Useful for compliance dashboards
   */
  async getStats(userId: string) {
    const logs = await this.prisma.aiActivityLog.findMany({
      where: { userId },
      select: {
        action: true,
        agent: true,
      },
    });

    const stats = {
      total: logs.length,
      byAction: {} as Record<string, number>,
      byAgent: {} as Record<string, number>,
      aiActionsCount: 0,
      humanActionsCount: 0,
    };

    logs.forEach((log) => {
      // Count by action
      stats.byAction[log.action] = (stats.byAction[log.action] || 0) + 1;

      // Count by agent
      stats.byAgent[log.agent] = (stats.byAgent[log.agent] || 0) + 1;

      // Separate AI vs human actions
      if (log.agent === 'human') {
        stats.humanActionsCount++;
      } else {
        stats.aiActionsCount++;
      }
    });

    return stats;
  }

  /**
   * Get recent activity for a user
   * 
   * Useful for "What did the AI do?" questions
   */
  async getRecentActivity(userId: string, limit: number = 20) {
    return this.prisma.aiActivityLog.findMany({
      where: { userId },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    });
  }

  /**
   * Check if a specific action was logged
   * 
   * Useful for compliance verification
   */
  async hasAction(
    userId: string,
    action: AuditAction,
    since?: Date,
  ): Promise<boolean> {
    const where: any = {
      userId,
      action,
    };

    if (since) {
      where.createdAt = {
        gte: since,
      };
    }

    const count = await this.prisma.aiActivityLog.count({ where });
    return count > 0;
  }
}
