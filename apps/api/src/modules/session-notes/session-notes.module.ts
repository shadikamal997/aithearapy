/**
 * STEP 16: Session Notes Module
 * 
 * Provides AI-assisted clinical note drafting with:
 * - Therapist-controlled workflow
 * - AI generates drafts only on request
 * - Therapist must explicitly approve
 * - Full version history tracking
 * - AI cannot modify approved notes
 */

import { Module } from '@nestjs/common';
import { SessionNotesController } from './session-notes.controller';
import { SessionNotesService } from './session-notes.service';
import { DatabaseModule } from '../../common/database.module';
import { AISupervisorModule } from '../ai-supervisor/ai-supervisor.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [DatabaseModule, AISupervisorModule, AuditModule],
  controllers: [SessionNotesController],
  providers: [SessionNotesService],
  exports: [SessionNotesService],
})
export class SessionNotesModule {}
