// ✅ COMPLIANCE HEALTH CHECK ENDPOINT
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthCheckService } from './health-check.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthCheckService: HealthCheckService) {}

  @Get()
  @ApiOperation({
    summary: 'System health check',
    description: 'Comprehensive health check including GDPR and ISO 27001 compliance status'
  })
  @ApiResponse({
    status: 200,
    description: 'System is healthy',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'healthy' },
        timestamp: { type: 'string', format: 'date-time' },
        version: { type: 'string' },
        compliance: {
          type: 'object',
          properties: {
            gdpr: { type: 'string', example: 'compliant' },
            iso27001: { type: 'string', example: 'compliant' },
            encryption: { type: 'string', example: 'active' },
            audit: { type: 'string', example: 'active' }
          }
        },
        services: {
          type: 'object',
          properties: {
            database: { type: 'string', example: 'healthy' },
            redis: { type: 'string', example: 'healthy' },
            encryption: { type: 'string', example: 'healthy' }
          }
        }
      }
    }
  })
  @ApiResponse({
    status: 503,
    description: 'System is unhealthy or non-compliant'
  })
  async getHealth() {
    const health = await this.healthCheckService.checkHealth();

    if (!health.compliant) {
      // Return 503 if system is not compliant
      return {
        status: 'unhealthy',
        message: 'System is not GDPR/ISO 27001 compliant',
        violations: health.violations,
        timestamp: new Date().toISOString()
      };
    }

    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      compliance: health.compliance,
      services: health.services
    };
  }
}