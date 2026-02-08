/**
 * STEP 6: Therapist Profiles Module
 * 
 * Manages therapist marketplace profiles.
 */

import { Module } from '@nestjs/common';
import { TherapistProfileService } from './therapist-profile.service';
import { TherapistProfileController } from './therapist-profile.controller';
import { PublicTherapistController } from './public-therapist.controller';
import { PrismaModule } from '../../common/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { LanguagesModule } from '../languages/languages.module';
import { TopicsModule } from '../topics/topics.module';

@Module({
  imports: [PrismaModule, AuditModule, LanguagesModule, TopicsModule],
  controllers: [TherapistProfileController, PublicTherapistController],
  providers: [TherapistProfileService],
  exports: [TherapistProfileService],
})
export class TherapistProfilesModule {}
