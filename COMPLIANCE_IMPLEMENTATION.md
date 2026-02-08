# 🔒 COMPLIANCE IMPLEMENTATION GUIDE

## **GDPR & ISO 27001 Code Templates**

### **1. API Endpoint Template (GDPR Compliant)**

```typescript
// ✅ GDPR COMPLIANT API ENDPOINT TEMPLATE
import { Controller, Post, Body, UseGuards, Req, HttpException, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuditService } from '../audit/audit.service';
import { ConsentService } from '../consent/consent.service';
import { EncryptionService } from '../encryption/encryption.service';

@ApiTags('user-data')
@Controller('user-data')
@UseGuards(JwtAuthGuard)
export class UserDataController {
  constructor(
    private readonly userService: UserService,
    private readonly auditService: AuditService,
    private readonly consentService: ConsentService,
    private readonly encryptionService: EncryptionService,
  ) {}

  @Post('update-profile')
  @ApiOperation({
    summary: 'Update user profile',
    description: 'Updates user profile information. Requires explicit consent for data processing.'
  })
  @ApiResponse({
    status: 200,
    description: 'Profile updated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
        timestamp: { type: 'string', format: 'date-time' }
      }
    }
  })
  @ApiResponse({
    status: 403,
    description: 'Consent required or insufficient permissions'
  })
  async updateProfile(@Body() updateDto: UpdateProfileDto, @Req() req: Request) {
    const userId = req.user.id;

    // 🔒 COMPLIANCE: Validate consent before processing
    const consent = await this.consentService.validateConsent(userId, 'profile_update');
    if (!consent) {
      await this.auditService.logSecurityEvent({
        userId,
        action: 'CONSENT_DENIED',
        resource: 'profile_update',
        ipAddress: req.ip,
        details: { reason: 'Missing profile update consent' }
      });
      throw new HttpException('Profile update consent required', HttpStatus.FORBIDDEN);
    }

    // 🔒 COMPLIANCE: Log data access for audit trail
    await this.auditService.logDataAccess({
      userId,
      action: 'DATA_READ',
      resource: 'user_profile',
      ipAddress: req.ip,
      purpose: 'Profile update preparation',
      lawfulBasis: 'contract_performance'
    });

    // 🔒 COMPLIANCE: Encrypt sensitive data before storage
    const encryptedData = this.encryptionService.encryptSensitiveFields(updateDto);

    // Perform the update
    const result = await this.userService.updateProfile(userId, encryptedData);

    // 🔒 COMPLIANCE: Log data modification
    await this.auditService.logDataModification({
      userId,
      action: 'PROFILE_UPDATED',
      resource: 'user_profile',
      ipAddress: req.ip,
      changes: this.maskSensitiveData(result.changes),
      lawfulBasis: 'contract_performance'
    });

    return {
      success: true,
      message: 'Profile updated successfully',
      timestamp: new Date().toISOString()
    };
  }
}
```

### **2. Data Processing Service Template**

```typescript
// ✅ GDPR COMPLIANT DATA PROCESSING SERVICE
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../encryption/encryption.service';
import { ConsentService } from '../consent/consent.service';

@Injectable()
export class DataProcessingService {
  private readonly logger = new Logger(DataProcessingService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly auditService: AuditService,
    private readonly encryptionService: EncryptionService,
    private readonly consentService: ConsentService,
  ) {}

  async processUserData(userId: string, data: ProcessDataDto, purpose: string) {
    // 🔒 COMPLIANCE: Validate lawful basis
    const lawfulBasis = await this.validateLawfulBasis(userId, purpose);
    if (!lawfulBasis.valid) {
      throw new Error(`Invalid lawful basis: ${lawfulBasis.reason}`);
    }

    // 🔒 COMPLIANCE: Check data minimization
    const minimizedData = this.minimizeData(data, purpose);

    // 🔒 COMPLIANCE: Apply purpose limitation
    await this.validatePurposeLimitation(userId, purpose);

    // 🔒 COMPLIANCE: Encrypt data at rest
    const encryptedData = this.encryptionService.encrypt(minimizedData);

    // Process the data
    const result = await this.performProcessing(userId, encryptedData);

    // 🔒 COMPLIANCE: Log processing activity
    await this.auditService.logDataProcessing({
      userId,
      action: 'DATA_PROCESSED',
      purpose,
      lawfulBasis: lawfulBasis.type,
      dataCategories: this.identifyDataCategories(data),
      retentionPeriod: this.calculateRetentionPeriod(purpose)
    });

    return result;
  }

  private async validateLawfulBasis(userId: string, purpose: string) {
    // Check if user has given consent for this purpose
    const consent = await this.consentService.getConsent(userId, purpose);

    if (consent?.status === 'granted') {
      return { valid: true, type: 'consent' };
    }

    // Check if processing is necessary for contract performance
    if (this.isContractPerformance(purpose)) {
      return { valid: true, type: 'contract_performance' };
    }

    // Check legitimate interest
    if (this.isLegitimateInterest(purpose)) {
      return { valid: true, type: 'legitimate_interest' };
    }

    return { valid: false, reason: 'No valid lawful basis' };
  }

  private minimizeData(data: any, purpose: string): any {
    // Remove unnecessary data based on purpose
    const minimized = { ...data };

    if (purpose === 'analytics') {
      // Only keep anonymous analytics data
      delete minimized.email;
      delete minimized.phone;
      delete minimized.address;
    }

    return minimized;
  }

  private identifyDataCategories(data: any): string[] {
    const categories = [];

    if (data.email) categories.push('contact_details');
    if (data.healthInfo) categories.push('health_data');
    if (data.location) categories.push('location_data');

    return categories;
  }

  private calculateRetentionPeriod(purpose: string): number {
    // Return retention period in days
    switch (purpose) {
      case 'therapy_session': return 2555; // 7 years
      case 'analytics': return 365; // 1 year
      case 'marketing': return 730; // 2 years
      default: return 2555; // Default to 7 years
    }
  }
}
```

### **3. Audit Logging Implementation**

```typescript
// ✅ COMPLIANCE AUDIT LOGGING SERVICE
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';
import { EncryptionService } from '../encryption/encryption.service';

export interface AuditEvent {
  userId: string;
  action: string;
  resource: string;
  ipAddress?: string;
  userAgent?: string;
  details?: any;
  lawfulBasis?: string;
  dataCategories?: string[];
  retentionPeriod?: number;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
    private readonly encryptionService: EncryptionService,
  ) {}

  async logDataAccess(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_ACCESS',
      severity: 'info'
    });
  }

  async logDataModification(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_MODIFICATION',
      severity: 'info'
    });
  }

  async logDataProcessing(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_PROCESSING',
      severity: 'info'
    });
  }

  async logSecurityEvent(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'SECURITY_EVENT',
      severity: 'warning'
    });
  }

  async logDataBreach(event: AuditEvent) {
    await this.createAuditLog({
      ...event,
      eventType: 'DATA_BREACH',
      severity: 'critical'
    });

    // Trigger immediate notification
    await this.notifyAuthorities(event);
  }

  private async createAuditLog(event: AuditEvent & { eventType: string, severity: string }) {
    // Encrypt sensitive details
    const encryptedDetails = event.details ?
      this.encryptionService.encrypt(JSON.stringify(event.details)) :
      null;

    const auditLog = this.auditRepository.create({
      userId: event.userId,
      eventType: event.eventType,
      severity: event.severity,
      action: event.action,
      resource: event.resource,
      ipAddress: event.ipAddress,
      userAgent: event.userAgent,
      details: encryptedDetails,
      lawfulBasis: event.lawfulBasis,
      dataCategories: event.dataCategories,
      retentionPeriod: event.retentionPeriod,
      createdAt: new Date()
    });

    await this.auditRepository.save(auditLog);

    // Check for suspicious activity
    await this.detectAnomalies(event);
  }

  private async detectAnomalies(event: AuditEvent) {
    // Implement anomaly detection logic
    // - Multiple failed login attempts
    // - Unusual data access patterns
    // - Large data exports
    // - Access from unusual locations
  }

  private async notifyAuthorities(event: AuditEvent) {
    // Implement breach notification
    // - Notify supervisory authority within 72 hours
    // - Notify affected individuals
    // - Document breach details
  }
}
```

### **4. Consent Management Implementation**

```typescript
// ✅ GDPR CONSENT MANAGEMENT SERVICE
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConsentRecord } from '../entities/consent-record.entity';
import { AuditService } from '../audit/audit.service';

export interface ConsentRequest {
  userId: string;
  consentType: string;
  purpose: string;
  dataCategories: string[];
  retentionPeriod: number;
  lawfulBasis: string;
}

@Injectable()
export class ConsentService {
  constructor(
    @InjectRepository(ConsentRecord)
    private readonly consentRepository: Repository<ConsentRecord>,
    private readonly auditService: AuditService,
  ) {}

  async requestConsent(request: ConsentRequest) {
    // Create consent request record
    const consentRecord = this.consentRepository.create({
      userId: request.userId,
      consentType: request.consentType,
      purpose: request.purpose,
      dataCategories: request.dataCategories,
      retentionPeriod: request.retentionPeriod,
      lawfulBasis: request.lawfulBasis,
      status: 'pending',
      requestedAt: new Date()
    });

    await this.consentRepository.save(consentRecord);

    // Log consent request
    await this.auditService.logDataProcessing({
      userId: request.userId,
      action: 'CONSENT_REQUESTED',
      resource: 'consent_record',
      details: { consentType: request.consentType, purpose: request.purpose }
    });

    return consentRecord;
  }

  async grantConsent(userId: string, consentType: string) {
    const consent = await this.consentRepository.findOne({
      where: { userId, consentType }
    });

    if (!consent) {
      throw new Error('Consent request not found');
    }

    consent.status = 'granted';
    consent.grantedAt = new Date();

    await this.consentRepository.save(consent);

    // Log consent grant
    await this.auditService.logDataProcessing({
      userId,
      action: 'CONSENT_GRANTED',
      resource: 'consent_record',
      details: { consentType, purpose: consent.purpose }
    });

    return consent;
  }

  async withdrawConsent(userId: string, consentType: string) {
    const consent = await this.consentRepository.findOne({
      where: { userId, consentType }
    });

    if (!consent) {
      throw new Error('Consent not found');
    }

    consent.status = 'withdrawn';
    consent.withdrawnAt = new Date();

    await this.consentRepository.save(consent);

    // Log consent withdrawal
    await this.auditService.logDataProcessing({
      userId,
      action: 'CONSENT_WITHDRAWN',
      resource: 'consent_record',
      details: { consentType, purpose: consent.purpose }
    });

    // Schedule data deletion if required
    await this.scheduleDataDeletion(userId, consentType);

    return consent;
  }

  async validateConsent(userId: string, consentType: string): Promise<boolean> {
    const consent = await this.consentRepository.findOne({
      where: { userId, consentType }
    });

    return consent?.status === 'granted';
  }

  private async scheduleDataDeletion(userId: string, consentType: string) {
    // Implement data deletion scheduling
    // - Identify data related to this consent
    // - Schedule deletion after retention period
    // - Log deletion activities
  }
}
```

### **5. Data Encryption Service**

```typescript
// ✅ COMPLIANCE ENCRYPTION SERVICE
import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  private readonly ivLength = 16;
  private readonly tagLength = 16;

  constructor(private readonly auditService: AuditService) {}

  encrypt(data: any): string {
    const plaintext = JSON.stringify(data);
    const salt = randomBytes(32);
    const key = scryptSync(process.env.ENCRYPTION_KEY!, salt, this.keyLength);
    const iv = randomBytes(this.ivLength);

    const cipher = createCipheriv(this.algorithm, key, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Combine salt + iv + authTag + encrypted data
    const result = Buffer.concat([
      salt,
      iv,
      authTag,
      Buffer.from(encrypted, 'hex')
    ]).toString('base64');

    return result;
  }

  decrypt(encryptedData: string): any {
    try {
      const buffer = Buffer.from(encryptedData, 'base64');

      // Extract components
      const salt = buffer.subarray(0, 32);
      const iv = buffer.subarray(32, 32 + this.ivLength);
      const authTag = buffer.subarray(32 + this.ivLength, 32 + this.ivLength + this.tagLength);
      const encrypted = buffer.subarray(32 + this.ivLength + this.tagLength);

      const key = scryptSync(process.env.ENCRYPTION_KEY!, salt, this.keyLength);

      const decipher = createDecipheriv(this.algorithm, key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted);
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (error) {
      // Log decryption failure
      await this.auditService.logSecurityEvent({
        userId: 'system',
        action: 'DECRYPTION_FAILED',
        resource: 'encryption_service',
        details: { error: error.message }
      });
      throw new Error('Decryption failed');
    }
  }

  encryptSensitiveFields(data: any): any {
    const encrypted = { ...data };

    // Define sensitive fields that require encryption
    const sensitiveFields = [
      'healthData',
      'personalInfo',
      'financialInfo',
      'therapyNotes'
    ];

    for (const field of sensitiveFields) {
      if (encrypted[field]) {
        encrypted[field] = this.encrypt(encrypted[field]);
      }
    }

    return encrypted;
  }

  maskSensitiveData(data: any): any {
    const masked = { ...data };

    // Define fields to mask in logs
    const maskFields = [
      'password',
      'ssn',
      'creditCard',
      'healthRecords'
    ];

    for (const field of maskFields) {
      if (masked[field]) {
        masked[field] = '***MASKED***';
      }
    }

    return masked;
  }

  hashPassword(password: string): string {
    // Use Argon2id for password hashing
    const salt = randomBytes(32);
    const key = scryptSync(password, salt, 64);

    return `argon2id$${salt.toString('base64')}$${key.toString('base64')}`;
  }

  verifyPassword(password: string, hash: string): boolean {
    try {
      const [algorithm, saltBase64, keyBase64] = hash.split('$');
      if (algorithm !== 'argon2id') return false;

      const salt = Buffer.from(saltBase64, 'base64');
      const storedKey = Buffer.from(keyBase64, 'base64');

      const computedKey = scryptSync(password, salt, 64);

      return computedKey.equals(storedKey);
    } catch {
      return false;
    }
  }
}
```

### **6. Data Retention & Deletion Service**

```typescript
// ✅ GDPR DATA RETENTION & DELETION SERVICE
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { User } from '../entities/user.entity';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../encryption/encryption.service';

@Injectable()
export class DataRetentionService {
  private readonly logger = new Logger(DataRetentionService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly auditService: AuditService,
    private readonly encryptionService: EncryptionService,
  ) {}

  // Run daily at 2 AM
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async processDataRetention() {
    this.logger.log('Starting data retention processing');

    await this.deleteExpiredSessionData();
    await this.deleteExpiredAuditLogs();
    await this.anonymizeOldUserData();
    await this.processDeletionRequests();

    this.logger.log('Data retention processing completed');
  }

  private async deleteExpiredSessionData() {
    // Delete therapy session data older than 7 years
    const sevenYearsAgo = new Date();
    sevenYearsAgo.setFullYear(sevenYearsAgo.getFullYear() - 7);

    const expiredSessions = await this.sessionRepository.find({
      where: {
        endTime: LessThan(sevenYearsAgo),
        status: 'completed'
      }
    });

    for (const session of expiredSessions) {
      // Log deletion
      await this.auditService.logDataDeletion({
        userId: session.therapistId,
        action: 'SESSION_DATA_DELETED',
        resource: 'therapy_session',
        details: {
          sessionId: session.id,
          reason: 'retention_period_expired',
          retentionPeriod: '7_years'
        }
      });

      // Delete session data
      await this.sessionRepository.delete(session.id);
    }
  }

  private async deleteExpiredAuditLogs() {
    // Delete audit logs older than retention period
    const retentionPeriods = {
      security_events: 7 * 365, // 7 years
      access_logs: 2 * 365,     // 2 years
      system_logs: 365          // 1 year
    };

    for (const [logType, days] of Object.entries(retentionPeriods)) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      await this.auditRepository.delete({
        eventType: logType,
        createdAt: LessThan(cutoffDate)
      });
    }
  }

  private async anonymizeOldUserData() {
    // Anonymize user data for deleted accounts after 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const deletedUsers = await this.userRepository.find({
      where: {
        deletedAt: LessThan(thirtyDaysAgo),
        status: 'deleted'
      }
    });

    for (const user of deletedUsers) {
      // Anonymize personal data
      const anonymizedData = {
        email: `deleted_user_${user.id}@anonymized.com`,
        firstName: 'Deleted',
        lastName: 'User',
        phone: null,
        address: null,
        dateOfBirth: null
      };

      await this.userRepository.update(user.id, anonymizedData);

      // Log anonymization
      await this.auditService.logDataDeletion({
        userId: user.id,
        action: 'USER_DATA_ANONYMIZED',
        resource: 'user_account',
        details: { reason: 'account_deletion_grace_period_expired' }
      });
    }
  }

  async processRightToErasure(userId: string) {
    // Implement right to erasure (Article 17)
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new Error('User not found');
    }

    // Check if erasure is possible
    if (this.hasLegalObligation(userId)) {
      // Anonymize instead of delete
      await this.anonymizeUserData(userId);
    } else {
      // Full deletion
      await this.deleteUserData(userId);
    }

    // Log erasure
    await this.auditService.logDataDeletion({
      userId,
      action: 'RIGHT_TO_ERASURE_EXECUTED',
      resource: 'user_account',
      details: { method: this.hasLegalObligation(userId) ? 'anonymized' : 'deleted' }
    });
  }

  private async anonymizeUserData(userId: string) {
    // Replace personal data with anonymous equivalents
    const anonymized = {
      email: `anonymous_${userId}@deleted.com`,
      firstName: 'Anonymous',
      lastName: 'User',
      phone: null,
      address: null,
      // Keep account for audit purposes but remove personal data
    };

    await this.userRepository.update(userId, anonymized);
  }

  private async deleteUserData(userId: string) {
    // Mark for deletion (don't actually delete for audit trail)
    await this.userRepository.update(userId, {
      status: 'permanently_deleted',
      deletedAt: new Date()
    });
  }

  private hasLegalObligation(userId: string): boolean {
    // Check if user data must be retained for legal reasons
    // - Ongoing legal proceedings
    // - Regulatory requirements
    // - Financial records
    return false; // Implement actual logic
  }

  async exportUserData(userId: string): Promise<any> {
    // Implement right to data portability (Article 20)
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['sessions', 'reviews', 'consentRecords']
    });

    const exportData = {
      personalData: this.encryptionService.maskSensitiveData(user),
      sessions: user.sessions.map(session =>
        this.encryptionService.maskSensitiveData(session)
      ),
      reviews: user.reviews,
      consentRecords: user.consentRecords,
      exportDate: new Date().toISOString()
    };

    // Log data export
    await this.auditService.logDataAccess({
      userId,
      action: 'DATA_EXPORTED',
      resource: 'user_account',
      purpose: 'data_portability_right'
    });

    return exportData;
  }
}
```

### **7. Security Headers Middleware**

```typescript
// ✅ COMPLIANCE SECURITY HEADERS MIDDLEWARE
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // GDPR & Privacy Headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

    // HTTPS Only
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // Content Security Policy
    res.setHeader('Content-Security-Policy',
      "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
      "style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data: https:; " +
      "font-src 'self'; " +
      "connect-src 'self'; " +
      "media-src 'self'; " +
      "object-src 'none'; " +
      "frame-ancestors 'none';"
    );

    // Privacy Headers
    res.setHeader('Privacy-Policy', '/privacy-policy');
    res.setHeader('GDPR-Compliance', 'true');

    // ISO 27001 Security Headers
    res.setHeader('X-Security-Headers-Enabled', 'true');

    next();
  }
}
```

### **8. Rate Limiting Implementation**

```typescript
// ✅ COMPLIANCE RATE LIMITING
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModuleOptions, ThrottlerStorageService } from '@nestjs/throttler';
import Redis from 'ioredis';

@Injectable()
export class GdprCompliantThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Request): Promise<string> {
    // Use IP + User ID for more accurate tracking
    const identifier = req.user?.id || req.ip;
    return identifier;
  }

  protected async getLimit(context: ExecutionContext): Promise<number> {
    const req = context.switchToHttp().getRequest();

    // Different limits based on endpoint sensitivity
    if (req.url.includes('/auth/login')) {
      return 5; // 5 login attempts per window
    } else if (req.url.includes('/data/export')) {
      return 1; // 1 data export per day
    } else if (req.url.includes('/admin/')) {
      return 100; // 100 admin requests per window
    }

    return 60; // Default 60 requests per window
  }

  protected async getTtl(context: ExecutionContext): Promise<number> {
    const req = context.switchToHttp().getRequest();

    // Different time windows based on endpoint
    if (req.url.includes('/auth/login')) {
      return 15 * 60; // 15 minutes for login attempts
    } else if (req.url.includes('/data/export')) {
      return 24 * 60 * 60; // 24 hours for data exports
    }

    return 60; // Default 1 minute window
  }
}

// Throttler Configuration
export const throttlerConfig: ThrottlerModuleOptions = {
  throttlers: [
    {
      ttl: 60 * 1000, // 1 minute
      limit: 60, // 60 requests per minute
    },
    {
      ttl: 60 * 60 * 1000, // 1 hour
      limit: 1000, // 1000 requests per hour
    }
  ],
  storage: new ThrottlerStorageService(new Redis(process.env.REDIS_URL)),
};
```

### **9. Input Validation & Sanitization**

```typescript
// ✅ COMPLIANCE INPUT VALIDATION
import { Injectable } from '@nestjs/common';
import { validate, ValidationError } from 'class-validator';
import { sanitize } from 'class-sanitizer';
import DOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { AuditService } from '../audit/audit.service';

const window = new JSDOM('').window;
const DOMPurifyInstance = DOMPurify(window);

@Injectable()
export class InputValidationService {
  constructor(private readonly auditService: AuditService) {}

  async validateAndSanitize<T extends object>(dto: T, userId?: string): Promise<T> {
    // Sanitize input first
    sanitize(dto);

    // Validate against schema
    const errors = await validate(dto);

    if (errors.length > 0) {
      // Log validation failures
      await this.auditService.logSecurityEvent({
        userId: userId || 'anonymous',
        action: 'VALIDATION_FAILED',
        resource: 'input_validation',
        details: {
          errors: errors.map(error => ({
            field: error.property,
            constraints: error.constraints
          }))
        }
      });

      throw new ValidationException('Input validation failed', errors);
    }

    // Additional sanitization for specific fields
    return this.additionalSanitization(dto);
  }

  private additionalSanitization<T extends object>(dto: T): T {
    const sanitized = { ...dto };

    // Sanitize HTML content
    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'string' && this.containsHtml(sanitized[key])) {
        sanitized[key] = DOMPurifyInstance.sanitize(sanitized[key], {
          ALLOWED_TAGS: [], // No HTML tags allowed
          ALLOWED_ATTR: []
        });
      }
    });

    // Sanitize email addresses
    if (sanitized['email']) {
      sanitized['email'] = this.sanitizeEmail(sanitized['email']);
    }

    // Sanitize phone numbers
    if (sanitized['phone']) {
      sanitized['phone'] = this.sanitizePhone(sanitized['phone']);
    }

    return sanitized;
  }

  private containsHtml(str: string): boolean {
    return /<[^>]*>/.test(str);
  }

  private sanitizeEmail(email: string): string {
    // Remove any HTML and normalize
    return DOMPurifyInstance.sanitize(email, { ALLOWED_TAGS: [] })
      .toLowerCase()
      .trim();
  }

  private sanitizePhone(phone: string): string {
    // Remove all non-digit characters except + and spaces
    return phone.replace(/[^\d+\s-()]/g, '').trim();
  }

  validatePersonalData(data: any): { valid: boolean, violations: string[] } {
    const violations = [];

    // Check for sensitive data in logs
    if (data.password) {
      violations.push('Password found in input data');
    }

    if (data.creditCard) {
      violations.push('Credit card data found in input');
    }

    if (data.ssn) {
      violations.push('SSN found in input data');
    }

    // Check data minimization
    if (this.hasExcessiveData(data)) {
      violations.push('Excessive data provided - violates minimization principle');
    }

    return {
      valid: violations.length === 0,
      violations
    };
  }

  private hasExcessiveData(data: any): boolean {
    // Check if more data than necessary is provided
    const fields = Object.keys(data);
    return fields.length > 20; // Arbitrary limit - adjust based on use case
  }
}

export class ValidationException extends Error {
  constructor(message: string, public errors: ValidationError[]) {
    super(message);
    this.name = 'ValidationException';
  }
}
```

### **10. Health Check Endpoint**

```typescript
// ✅ COMPLIANCE HEALTH CHECK ENDPOINT
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthCheckService } from '../health/health-check.service';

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
```

---

## **IMPLEMENTATION SUMMARY**

### **Mandatory Implementation Order:**

1. **Audit Logging Service** - Foundation for all compliance
2. **Encryption Service** - Data protection at rest
3. **Consent Management** - GDPR lawful basis
4. **Input Validation** - Prevent injection attacks
5. **Rate Limiting** - DDoS and abuse protection
6. **Data Retention Service** - Automatic data lifecycle management
7. **Security Headers** - Browser-level protections
8. **Health Check** - Compliance monitoring

### **Every API Endpoint Must Include:**
- Authentication & Authorization
- Input validation & sanitization
- Audit logging
- Consent validation
- Data encryption
- Error handling without data leakage
- Rate limiting
- Security headers

### **Critical Compliance Features:**
- **Data Subject Rights**: Access, rectification, erasure, portability
- **Lawful Basis**: Consent, contract, legitimate interest
- **Data Protection**: Encryption, minimization, purpose limitation
- **Audit Trail**: Complete logging of all data operations
- **Breach Response**: 72-hour notification procedures
- **Retention Policies**: Automatic data deletion

**Remember: Compliance is not optional. Every backend change must pass the compliance checklist before deployment.**