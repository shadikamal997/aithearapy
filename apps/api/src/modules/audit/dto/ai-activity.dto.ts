/**
 * AI activity log DTO
 * Used by GET /audit/ai-activity
 */
export class AiActivityDto {
  /**
   * Agent that performed the action
   */
  agent: string;

  /**
   * Action type
   */
  action: string;

  /**
   * When action occurred
   */
  timestamp: string;

  /**
   * Who triggered it
   */
  triggeredBy?: string;

  /**
   * Input summary
   */
  inputSummary?: string;

  /**
   * Output summary
   */
  outputSummary?: string;
}
