import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RegionService } from '../region/region.service';

/**
 * Kill Switch Service - EMERGENCY AI CONTROL
 * 
 * Provides multiple layers of AI shutdown:
 * 1. Global kill switch (all AI off)
 * 2. Region-level kill switch (disable AI for entire regions)
 * 3. Therapist-level kill switch (individual therapist control)
 * 4. Client-level kill switch (per-client AI control)
 * 
 * CRITICAL: These switches override all other settings.
 * If ANY switch is OFF, AI is blocked.
 */
@Injectable()
export class KillSwitchService {
  private readonly logger = new Logger(KillSwitchService.name);

  // Cache for performance (refresh every 30 seconds)
  private globalAIEnabled: boolean = true;
  private disabledRegions: Set<string> = new Set();
  private lastRefresh: number = 0;
  private readonly CACHE_TTL = 30000; // 30 seconds

  constructor(
    private readonly prisma: PrismaService,
    private readonly regionService: RegionService,
  ) {
    this.refreshCache();
  }

  /**
   * Check if AI is enabled at all levels
   * Returns true only if ALL switches are ON
   */
  async isAIEnabled(
    region: string,
    therapistId: string,
    clientId: string,
  ): Promise<{
    enabled: boolean;
    reason?: string;
    level?: 'global' | 'region' | 'therapist' | 'client';
  }> {
    // Refresh cache if stale
    if (Date.now() - this.lastRefresh > this.CACHE_TTL) {
      await this.refreshCache();
    }

    // 1. GLOBAL KILL SWITCH
    if (!this.globalAIEnabled) {
      this.logger.warn('AI blocked: Global kill switch is OFF');
      return {
        enabled: false,
        reason: 'AI features are temporarily disabled system-wide',
        level: 'global',
      };
    }

    // 2. REGION KILL SWITCH
    if (this.disabledRegions.has(region)) {
      this.logger.warn(`AI blocked: Region ${region} is disabled`);
      return {
        enabled: false,
        reason: `AI features are not available in your region (${region})`,
        level: 'region',
      };
    }

    // 3. REGION CONFIGURATION (from config files)
    const regionConfig = this.regionService.getRegionConfig(region);
    if (!regionConfig?.aiAllowed) {
      return {
        enabled: false,
        reason: `AI features are not allowed in your region`,
        level: 'region',
      };
    }

    // 4. THERAPIST-LEVEL KILL SWITCH
    const therapist = await this.prisma.therapist.findUnique({
      where: { id: therapistId },
      select: { aiMode: true },
    });

    if (!therapist) {
      return {
        enabled: false,
        reason: 'Therapist not found',
        level: 'therapist',
      };
    }

    if (therapist.aiMode === 'off') {
      return {
        enabled: false,
        reason: 'AI is disabled for this therapist',
        level: 'therapist',
      };
    }

    // 5. CLIENT-LEVEL KILL SWITCH
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { aiAllowed: true },
    });

    if (!client) {
      return {
        enabled: false,
        reason: 'Client not found',
        level: 'client',
      };
    }

    if (!client.aiAllowed) {
      return {
        enabled: false,
        reason: 'AI is disabled for this client',
        level: 'client',
      };
    }

    // All checks passed
    return { enabled: true };
  }

  /**
   * Quick check: Is AI globally enabled?
   */
  isGlobalAIEnabled(): boolean {
    return this.globalAIEnabled;
  }

  /**
   * Quick check: Is region enabled?
   */
  isRegionEnabled(region: string): boolean {
    return !this.disabledRegions.has(region);
  }

  /**
   * Admin: Disable AI globally (EMERGENCY)
   */
  async disableGlobalAI(adminUserId: string, reason: string): Promise<void> {
    this.logger.warn(`GLOBAL AI DISABLED by admin ${adminUserId}: ${reason}`);
    
    process.env.GLOBAL_AI_ENABLED = 'false';
    this.globalAIEnabled = false;

    // Log in database
    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminUserId,
        agent: 'admin_assistant',
        action: 'global_ai_disabled',
        region: 'GL',
        metadata: {
          inputSummary: 'Global AI kill switch activated',
        },
      },
    });
  }

  /**
   * Admin: Enable AI globally
   */
  async enableGlobalAI(adminUserId: string): Promise<void> {
    this.logger.log(`GLOBAL AI ENABLED by admin ${adminUserId}`);
    
    process.env.GLOBAL_AI_ENABLED = 'true';
    this.globalAIEnabled = true;

    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminUserId,
        agent: 'admin_assistant',
        action: 'global_ai_enabled',
        region: 'GL',
        metadata: {
          inputSummary: 'Global AI kill switch deactivated',
        },
      },
    });
  }

  /**
   * Admin: Disable AI for a specific region
   */
  async disableRegion(
    region: string,
    adminUserId: string,
    reason: string,
  ): Promise<void> {
    this.logger.warn(`AI DISABLED for region ${region} by admin ${adminUserId}: ${reason}`);
    
    const currentDisabled = process.env.DISABLED_REGIONS?.split(',').filter(r => r) || [];
    if (!currentDisabled.includes(region)) {
      currentDisabled.push(region);
      process.env.DISABLED_REGIONS = currentDisabled.join(',');
    }
    
    this.disabledRegions.add(region);

    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminUserId,
        agent: 'admin_assistant',
        action: 'region_ai_disabled',
        region: region.substring(0, 2),
        metadata: {
          inputSummary: `Region ${region} AI disabled`,
          reason,
        },
      },
    });
  }

  /**
   * Admin: Enable AI for a specific region
   */
  async enableRegion(region: string, adminUserId: string): Promise<void> {
    this.logger.log(`AI ENABLED for region ${region} by admin ${adminUserId}`);
    
    const currentDisabled = process.env.DISABLED_REGIONS?.split(',').filter(r => r && r !== region) || [];
    process.env.DISABLED_REGIONS = currentDisabled.join(',');
    
    this.disabledRegions.delete(region);

    await this.prisma.aiActivityLog.create({
      data: {
        userId: adminUserId,
        agent: 'admin_assistant',
        action: 'region_ai_enabled',
        region: region.substring(0, 2),
        metadata: {
          inputSummary: `Region ${region} AI enabled`,
        },
      },
    });
  }

  /**
   * Therapist: Toggle AI mode for self
   */
  async setTherapistAIMode(
    therapistId: string,
    mode: 'off' | 'assist' | 'suggest',
  ): Promise<void> {
    await this.prisma.therapist.update({
      where: { id: therapistId },
      data: { aiMode: mode },
    });

    this.logger.log(`Therapist ${therapistId} set AI mode to ${mode}`);
  }

  /**
   * Therapist: Toggle AI for specific client
   */
  async setClientAIEnabled(
    clientId: string,
    therapistId: string,
    enabled: boolean,
  ): Promise<void> {
    // Verify therapist owns this client
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, therapistId },
    });

    if (!client) {
      throw new Error('Client not found or not owned by therapist');
    }

    await this.prisma.client.update({
      where: { id: clientId },
      data: { aiAllowed: enabled },
    });

    this.logger.log(`Client ${clientId} AI set to ${enabled} by therapist ${therapistId}`);
  }

  /**
   * Get current system status
   */
  async getSystemStatus(): Promise<{
    globalAIEnabled: boolean;
    disabledRegions: string[];
    lastRefresh: Date;
  }> {
    await this.refreshCache();
    
    return {
      globalAIEnabled: this.globalAIEnabled,
      disabledRegions: Array.from(this.disabledRegions),
      lastRefresh: new Date(this.lastRefresh),
    };
  }

  /**
   * Refresh cache from environment and config
   */
  private async refreshCache(): Promise<void> {
    // Read from environment
    this.globalAIEnabled = process.env.GLOBAL_AI_ENABLED !== 'false';
    
    const disabledRegionsStr = process.env.DISABLED_REGIONS || '';
    this.disabledRegions = new Set(
      disabledRegionsStr.split(',').filter(r => r.trim()),
    );

    this.lastRefresh = Date.now();
  }
}
