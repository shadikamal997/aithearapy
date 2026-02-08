import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TherapistsController } from './therapists.controller';
import { TherapistsService } from './therapists.service';
import { TherapistVerificationService } from './therapist-verification.service';
import { LicenseExpiryScheduler } from './license-expiry.scheduler';
import { LicensedTherapistGuard } from './guards/licensed-therapist.guard';
import { DatabaseModule } from '../../common/database.module';

/**
 * Therapists Module
 * Provides therapist-specific settings, preferences, and verification
 */
@Module({
  imports: [DatabaseModule, ScheduleModule.forRoot()],
  controllers: [TherapistsController],
  providers: [
    TherapistsService,
    TherapistVerificationService,
    LicenseExpiryScheduler,
    LicensedTherapistGuard,
  ],
  exports: [
    TherapistsService,
    TherapistVerificationService,
    LicensedTherapistGuard,
  ],
})
export class TherapistsModule {}
