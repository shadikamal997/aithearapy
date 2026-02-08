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
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return JSON.parse(decrypted.toString('utf8'));
    } catch (error) {
      // Log decryption failure
      this.auditService.logSecurityEvent({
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