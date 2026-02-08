/**
 * AI settings response DTO
 * GET /therapists/me/ai-settings
 */
export class AiSettingsDto {
  /**
   * AI mode: 'off' | 'assist' | 'suggest'
   */
  aiMode: 'off' | 'assist' | 'suggest';

  /**
   * Allowed draft types
   */
  allowedDrafts: string[];

  /**
   * Default AI tone
   */
  defaultTone: string;
}

/**
 * Update AI settings request DTO
 * POST /therapists/me/ai-settings
 */
export class UpdateAiSettingsDto {
  /**
   * AI mode
   */
  aiMode?: 'off' | 'assist' | 'suggest';

  /**
   * Allowed draft types
   */
  allowedDrafts?: string[];

  /**
   * Default tone
   */
  defaultTone?: string;
}
