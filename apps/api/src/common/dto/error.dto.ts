/**
 * Standardized error response DTO
 * Used across all API endpoints to provide consistent error handling
 */
export class ErrorResponseDto {
  /**
   * Error code for programmatic handling
   * Examples: AI_DISABLED, PERMISSION_DENIED, NOT_FOUND, etc.
   */
  error: string;

  /**
   * Human-readable error message
   */
  message: string;

  /**
   * Optional additional context for debugging
   */
  details?: Record<string, any>;

  /**
   * HTTP status code
   */
  statusCode: number;

  /**
   * ISO timestamp of when error occurred
   */
  timestamp: string;

  /**
   * Request path that caused the error
   */
  path: string;
}

/**
 * Standard error codes used throughout the API
 */
export enum ApiErrorCode {
  // Authentication & Authorization
  UNAUTHORIZED = 'UNAUTHORIZED',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  INVALID_TOKEN = 'INVALID_TOKEN',

  // AI-related
  AI_DISABLED = 'AI_DISABLED',
  AI_NOT_ALLOWED = 'AI_NOT_ALLOWED',
  CLIENT_DECLINED_AI = 'CLIENT_DECLINED_AI',
  DRAFT_ALREADY_PROCESSED = 'DRAFT_ALREADY_PROCESSED',
  HIGH_RISK_CONTENT = 'HIGH_RISK_CONTENT',

  // Resource errors
  NOT_FOUND = 'NOT_FOUND',
  ALREADY_EXISTS = 'ALREADY_EXISTS',
  INVALID_STATE = 'INVALID_STATE',

  // Validation
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_REQUEST = 'INVALID_REQUEST',

  // Region/Compliance
  REGION_NOT_ALLOWED = 'REGION_NOT_ALLOWED',
  COMPLIANCE_VIOLATION = 'COMPLIANCE_VIOLATION',

  // Generic
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}
