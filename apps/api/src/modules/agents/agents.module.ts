/**
 * Agents Module
 * 
 * Central AI coordination module.
 * Wire everything together here.
 */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

// AI Provider
import { AiProviderService } from './ai-provider/ai-provider.service';

// Agents
import { SessionIntelligenceAgent } from './session-intelligence/session-intelligence.agent';
import { ClientSupportAgent } from './client-support/client-support.agent';

// Orchestrator
import { OrchestratorService } from './orchestrator.service';

// Safety
import { SafetyModule } from '../safety/safety.module';

// Prisma
import { PrismaModule } from '../../common/prisma.module';

// Region
import { RegionModule } from '../../region/region.module';

@Module({
  imports: [ConfigModule, SafetyModule, PrismaModule, RegionModule],
  providers: [
    // AI Provider (abstraction layer)
    AiProviderService,

    // Individual agents
    SessionIntelligenceAgent,
    ClientSupportAgent,

    // Orchestrator (gatekeeper)
    OrchestratorService,
  ],
  exports: [
    // Only export orchestrator
    // Forces all AI access through gatekeeper
    OrchestratorService,
  ],
})
export class AgentsModule {}
