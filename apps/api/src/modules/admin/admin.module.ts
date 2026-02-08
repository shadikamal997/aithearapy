import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { DatabaseModule } from '../../common/database.module';

/**
 * STEP 18: Admin Module
 * 
 * Centralized admin dashboard with comprehensive moderation capabilities:
 * 1. Therapist Verification (approve/reject/suspend)
 * 2. Abuse Moderation (confirm/dismiss with strike system)
 * 3. User Enforcement (suspend/ban/reactivate)
 * 4. Review Moderation (approve/reject)
 * 5. Room Management (deactivate/reactivate)
 * 6. Topic & Language Control
 * 7. Admin Analytics & Audit Logs
 * 
 * SECURITY:
 * - Only ADMIN role can access
 * - All actions are logged (AdminActionLog)
 * - No destructive deletes (only status changes)
 * - Admin cannot access live audio
 * - Admin cannot modify AI output
 * - Admin cannot override recording rules
 */
@Module({
  imports: [DatabaseModule],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
