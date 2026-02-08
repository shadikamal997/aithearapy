import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TherapistVerificationService } from '../therapists/therapist-verification.service';

/**
 * License Expiry Scheduler - AUTOMATIC ENFORCEMENT
 * 
 * Purpose:
 * - Check for expired licenses daily
 * - Auto-suspend therapists with expired licenses
 * - Prevent expired therapists from operating
 * 
 * Schedule: Runs daily at 2 AM
 * 
 * Security:
 * - Automatic, no manual intervention needed
 * - Admin must manually reinstate after renewal
 */
@Injectable()
export class LicenseExpiryScheduler {
  private readonly logger = new Logger(LicenseExpiryScheduler.name);

  constructor(
    private verificationService: TherapistVerificationService,
  ) {}

  /**
   * Check for expired licenses
   * 
   * Runs: Daily at 2:00 AM
   * 
   * Actions:
   * - Find all APPROVED therapists with expired licenses
   * - Set verificationStatus = SUSPENDED
   * - Log suspension reason
   * - Create audit log entry
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async checkExpiredLicenses() {
    this.logger.log('Starting license expiry check...');

    try {
      const result = await this.verificationService.suspendExpiredLicenses();

      this.logger.log(
        `License expiry check complete. Suspended ${result.suspended} therapist(s)`,
      );

      if (result.suspended > 0) {
        this.logger.warn(
          `The following therapists were suspended due to license expiry:`,
        );
        (result.profiles || []).forEach((profile: any) => {
          this.logger.warn(
            `- ${profile.fullName} (License: ${profile.licenseNumber})`,
          );
        });
      }

      return result;
    } catch (error) {
      this.logger.error('Error checking expired licenses:', error);
      throw error;
    }
  }

  /**
   * Manual trigger for license expiry check
   * 
   * Can be called by admin if needed
   */
  async triggerExpiryCheck() {
    this.logger.log('Manual license expiry check triggered');
    return this.checkExpiredLicenses();
  }
}
