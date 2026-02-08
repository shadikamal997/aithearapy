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
    const violations: string[] = [];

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