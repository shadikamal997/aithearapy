import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

/**
 * Metrics Service - Track Product Usage
 * 
 * Tracks key metrics for MVP launch:
 * - Therapist usage patterns
 * - AI approval rates
 * - Time saved estimates
 * - Client engagement
 */

export interface TherapistMetrics {
  therapistId: string;
  period: 'day' | 'week' | 'month';
  sessionsCompleted: number;
  aiDraftsGenerated: number;
  aiDraftsApproved: number;
  aiDraftsRejected: number;
  aiDraftsEdited: number;
  approvalRate: number;
  averageReviewTimeSeconds: number;
  estimatedTimeSavedMinutes: number;
  manualNotesCreated: number;
  aiMode: 'disabled' | 'assist' | 'full';
}

export interface ClientMetrics {
  clientId: string;
  period: 'day' | 'week' | 'month';
  moodLogsSubmitted: number;
  journalEntriesCreated: number;
  exercisesCompleted: number;
  aiEngagementCount: number;
  lastActivityDate: Date;
  dropoffRisk: 'low' | 'medium' | 'high';
}

export interface SystemMetrics {
  period: 'day' | 'week' | 'month';
  totalTherapists: number;
  activeTherapists: number;
  totalClients: number;
  activeClients: number;
  totalSessions: number;
  aiDraftsGenerated: number;
  aiDraftsApproved: number;
  globalApprovalRate: number;
  averageSessionDuration: number;
  regionsActive: string[];
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get therapist metrics for a specific period
   */
  async getTherapistMetrics(
    therapistId: string,
    period: 'day' | 'week' | 'month' = 'week',
  ): Promise<TherapistMetrics> {
    const startDate = this.getStartDate(period);

    // Get sessions
    const sessions = await this.prisma.session.count({
      where: {
        therapistId,
        scheduledAt: { gte: startDate },
        status: 'completed',
      },
    });

    // Get sessions for this therapist
    const therapistSessions = await this.prisma.session.findMany({
      where: {
        therapistId,
        scheduledAt: { gte: startDate },
      },
      select: { id: true },
    });

    const sessionIds = therapistSessions.map(s => s.id);

    // Get AI drafts for these sessions
    const aiDrafts = await this.prisma.aiDraft.findMany({
      where: {
        sessionId: { in: sessionIds },
      },
      select: {
        id: true,
        createdAt: true,
        approval: {
          select: {
            status: true,
          },
        },
      },
    });

    const approved = aiDrafts.filter(d => d.approval?.status === 'approved').length;
    const rejected = aiDrafts.filter(d => d.approval?.status === 'rejected').length;
    const total = aiDrafts.length;

    // Get approvals with timing
    const approvals = await this.prisma.aiApproval.findMany({
      where: {
        therapistId,
        approvedAt: { gte: startDate },
      },
      select: {
        editedContent: true,
        aiDraft: {
          select: {
            content: true,
            createdAt: true,
          },
        },
        approvedAt: true,
      },
    });

    // Calculate average review time
    const reviewTimes = approvals
      .filter(a => a.aiDraft)
      .map(a => {
        const draftTime = new Date(a.aiDraft.createdAt).getTime();
        const approvalTime = new Date(a.approvedAt).getTime();
        return (approvalTime - draftTime) / 1000; // seconds
      });

    const avgReviewTime =
      reviewTimes.length > 0
        ? reviewTimes.reduce((a, b) => a + b, 0) / reviewTimes.length
        : 0;

    // Calculate edited drafts (content changed)
    const edited = approvals.filter(a => {
      if (!a.aiDraft) return false;
      return a.editedContent !== null && a.editedContent !== a.aiDraft.content;
    }).length;

    // Estimate time saved (rough estimate: 10 min per note)
    const timeSaved = approved * 10;

    // Get manual notes for therapist's sessions
    const manualNotes = await this.prisma.sessionNote.count({
      where: {
        session: {
          therapistId,
        },
        createdAt: { gte: startDate },
      },
    });

    // Get therapist AI mode
    const therapist = await this.prisma.therapist.findUnique({
      where: { id: therapistId },
      select: { aiMode: true },
    });

    return {
      therapistId,
      period,
      sessionsCompleted: sessions,
      aiDraftsGenerated: total,
      aiDraftsApproved: approved,
      aiDraftsRejected: rejected,
      aiDraftsEdited: edited,
      approvalRate: total > 0 ? (approved / total) * 100 : 0,
      averageReviewTimeSeconds: Math.round(avgReviewTime),
      estimatedTimeSavedMinutes: timeSaved,
      manualNotesCreated: manualNotes,
      aiMode: therapist?.aiMode as any || 'disabled',
    };
  }

  /**
   * Get client metrics for a specific period
   */
  async getClientMetrics(
    clientId: string,
    period: 'day' | 'week' | 'month' = 'week',
  ): Promise<ClientMetrics> {
    const startDate = this.getStartDate(period);

    // Get mood logs
    const moodLogs = await this.prisma.moodLog.count({
      where: {
        clientId,
        loggedAt: { gte: startDate },
      },
    });

    // Get journal entries
    const journals = await this.prisma.journal.count({
      where: {
        clientId,
        createdAt: { gte: startDate },
      },
    });

    // Get exercises completed (mock - needs proper tracking)
    const exercises = 0; // TODO: Implement exercise completion tracking

    // Get AI engagement - Count activity for the client's userId
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { userId: true },
    });

    const aiEngagement = client
      ? await this.prisma.aiActivityLog.count({
          where: {
            userId: client.userId,
            createdAt: { gte: startDate },
          },
        })
      : 0;

    // Get last activity
    const lastMoodLog = await this.prisma.moodLog.findFirst({
      where: { clientId },
      orderBy: { loggedAt: 'desc' },
      select: { loggedAt: true },
    });

    const lastJournal = await this.prisma.journal.findFirst({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });

    const lastActivity = [
      lastMoodLog?.loggedAt,
      lastJournal?.createdAt,
    ]
      .filter(Boolean)
      .sort((a, b) => b!.getTime() - a!.getTime())[0] || new Date();

    // Calculate dropoff risk
    const daysSinceActivity = Math.floor(
      (Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24),
    );
    let dropoffRisk: 'low' | 'medium' | 'high' = 'low';
    if (daysSinceActivity > 14) dropoffRisk = 'high';
    else if (daysSinceActivity > 7) dropoffRisk = 'medium';

    return {
      clientId,
      period,
      moodLogsSubmitted: moodLogs,
      journalEntriesCreated: journals,
      exercisesCompleted: exercises,
      aiEngagementCount: aiEngagement,
      lastActivityDate: lastActivity,
      dropoffRisk,
    };
  }

  /**
   * Get system-wide metrics
   */
  async getSystemMetrics(
    period: 'day' | 'week' | 'month' = 'week',
  ): Promise<SystemMetrics> {
    const startDate = this.getStartDate(period);

    // Total and active therapists
    const totalTherapists = await this.prisma.therapist.count();
    const activeTherapists = await this.prisma.therapist.count({
      where: {
        sessions: {
          some: {
            scheduledAt: { gte: startDate },
          },
        },
      },
    });

    // Total and active clients
    const totalClients = await this.prisma.client.count();
    const activeClients = await this.prisma.client.count({
      where: {
        OR: [
          {
            moodLogs: {
              some: {
                loggedAt: { gte: startDate },
              },
            },
          },
          {
            sessions: {
              some: {
                scheduledAt: { gte: startDate },
              },
            },
          },
        ],
      },
    });

    // Sessions
    const totalSessions = await this.prisma.session.count({
      where: {
        scheduledAt: { gte: startDate },
        status: 'completed',
      },
    });

    // AI drafts
    const aiDraftsGenerated = await this.prisma.aiDraft.count({
      where: {
        createdAt: { gte: startDate },
      },
    });

    const aiDraftsApproved = await this.prisma.aiDraft.count({
      where: {
        createdAt: { gte: startDate },
        approval: {
          status: 'approved',
        },
      },
    });

    // Approval rate
    const approvalRate =
      aiDraftsGenerated > 0
        ? (aiDraftsApproved / aiDraftsGenerated) * 100
        : 0;

    // Average session duration
    const sessions = await this.prisma.session.findMany({
      where: {
        scheduledAt: { gte: startDate },
        status: 'completed',
      },
      select: { durationMinutes: true },
    });

    const avgSessionDuration =
      sessions.length > 0
        ? sessions.reduce((sum, s) => sum + s.durationMinutes, 0) / sessions.length
        : 0;

    // Active regions
    const regions = await this.prisma.user.groupBy({
      by: ['region'],
      where: {
        createdAt: { gte: startDate },
      },
    });

    return {
      period,
      totalTherapists,
      activeTherapists,
      totalClients,
      activeClients,
      totalSessions,
      aiDraftsGenerated,
      aiDraftsApproved,
      globalApprovalRate: Math.round(approvalRate * 10) / 10,
      averageSessionDuration: Math.round(avgSessionDuration),
      regionsActive: regions.map(r => r.region),
    };
  }

  /**
   * Get start date for period
   */
  private getStartDate(period: 'day' | 'week' | 'month'): Date {
    const now = new Date();
    switch (period) {
      case 'day':
        return new Date(now.setDate(now.getDate() - 1));
      case 'week':
        return new Date(now.setDate(now.getDate() - 7));
      case 'month':
        return new Date(now.setMonth(now.getMonth() - 1));
    }
  }

  /**
   * Track event (for custom metrics)
   */
  async trackEvent(
    event: string,
    userId: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    this.logger.log(`Event: ${event} by user ${userId}`);
    // In production, send to analytics service (Mixpanel, Amplitude, etc.)
  }
}
