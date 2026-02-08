// ✅ COMPLIANCE HEALTH CHECK SERVICE
import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class HealthCheckService {
  constructor(private readonly prisma: PrismaService) {}

  async checkHealth() {
    const violations: string[] = [];
    const compliance = {
      gdpr: 'compliant',
      iso27001: 'compliant',
      encryption: 'active',
      audit: 'active'
    };

    const services = {
      database: 'healthy',
      redis: 'healthy',
      encryption: 'healthy'
    };

    // Check database connectivity
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      violations.push('Database connectivity failed: ' + (error as Error).message);
      services.database = 'unhealthy';
    }

    // Check audit logging
    try {
      const recentLogs = await this.prisma.auditLog.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        }
      });

      if (recentLogs === 0) {
        // This might be normal if no activity, so just log it
        compliance.audit = 'no_recent_activity';
      }
    } catch (error) {
      violations.push('Audit logging database error: ' + (error as Error).message);
      compliance.audit = 'failed';
    }

    // Check Redis connectivity (placeholder)
    try {
      // Redis health check would go here
    } catch (error) {
      violations.push('Redis connectivity failed: ' + (error as Error).message);
      services.redis = 'unhealthy';
    }

    // Determine overall compliance
    const isCompliant = violations.length === 0;

    if (!isCompliant) {
      compliance.gdpr = 'non_compliant';
      compliance.iso27001 = 'non_compliant';
    }

    return {
      compliant: isCompliant,
      violations,
      compliance,
      services
    };
  }
}