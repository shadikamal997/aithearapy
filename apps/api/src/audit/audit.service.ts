// ✅ COMPLIANCE AUDIT LOGGING SERVICE
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

export interface AuditEvent {
  userId: string;
  action: string;
  resource: string;
  ipAddress?: string;
  userAgent?: string;
  details?: any;
  lawfulBasis?: string;
  dataCategories?: string[];
  retentionPeriod?: number;
  purpose?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async logDataAccess(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_ACCESS',
      severity: 'info'
    });
  }

  async logDataModification(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_MODIFICATION',
      severity: 'info'
    });
  }

  async logDataProcessing(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_PROCESSING',
      severity: 'info'
    });
  }

  async logSecurityEvent(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'SECURITY_EVENT',
      severity: 'warning'
    });
  }

  async logDataBreach(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_BREACH',
      severity: 'critical'
    });

    // Trigger immediate notification
    await this.notifyAuthorities(event);
  }

  async logDataDeletion(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_DELETION',
      severity: 'info'
    });
  }

  private async createAuditLog(event: AuditEvent & { eventType: string, severity: string }) {
    // Encrypt sensitive details
    const encryptedDetails = event.details ?
      JSON.stringify(event.details) : // For now, just stringify - encryption would be added later
      null;

    await this.prisma.auditLog.create({
      data: {
        userId: event.userId,
        eventType: event.eventType as any,
        severity: event.severity as any,
        action: event.action,
        resource: event.resource,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
        details: encryptedDetails,
        lawfulBasis: event.lawfulBasis,
        dataCategories: event.dataCategories,
        retentionPeriod: event.retentionPeriod,
        createdAt: new Date()
      }
    });

    // Check for suspicious activity
    await this.detectAnomalies(event);
  }

  private async detectAnomalies(event: AuditEvent) {
    // Implement anomaly detection logic
    // - Multiple failed login attempts
    // - Unusual data access patterns
    // - Large data exports
    // - Access from unusual locations
  }

  private async notifyAuthorities(event: AuditEvent) {
    // Implement breach notification
    // - Notify supervisory authority within 72 hours
    // - Notify affected individuals
    // - Document breach details
  }
}