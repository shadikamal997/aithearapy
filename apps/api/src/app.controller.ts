import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { UserRole, Permission, Region } from '@therapy-platform/shared';
import { PrismaService } from './common/prisma.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  async getHealth() {
    const dbHealthy = await this.prisma.isHealthy();
    
    return {
      status: dbHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      platform: 'Therapy Platform API',
      database: dbHealthy ? 'connected' : 'disconnected',
      roles: Object.values(UserRole),
      regions: Object.values(Region),
    };
  }

  @Get('stats')
  async getStats() {
    try {
      const [
        userCount,
        therapistCount,
        clientCount,
        sessionCount,
        aiDraftCount,
        pendingApprovals,
      ] = await Promise.all([
        this.prisma.user.count(),
        this.prisma.therapist.count(),
        this.prisma.client.count(),
        this.prisma.session.count(),
        this.prisma.aiDraft.count(),
        this.prisma.aiApproval.count({
          where: { status: 'pending' },
        }),
      ]);

      return {
        users: userCount,
        therapists: therapistCount,
        clients: clientCount,
        sessions: sessionCount,
        aiDrafts: aiDraftCount,
        pendingApprovals,
      };
    } catch (error) {
      return {
        error: 'Database not initialized. Run migrations first.',
      };
    }
  }
}
