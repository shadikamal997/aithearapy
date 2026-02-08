/**
 * Request DTO for creating a mood log
 * POST /mood-logs
 */
export class CreateMoodLogDto {
  /**
   * Mood rating (1-10 scale)
   */
  mood: number;

  /**
   * Energy level (1-10 scale)
   */
  energy: number;

  /**
   * Anxiety level (1-10 scale)
   */
  anxiety: number;

  /**
   * Optional text note
   */
  note?: string;
}

/**
 * Response DTO for mood log
 */
export class MoodLogResponseDto {
  /**
   * Log ID
   */
  id: string;

  /**
   * Date of log
   */
  date: string;

  /**
   * Mood rating
   */
  mood: number;

  /**
   * Energy level
   */
  energy: number;

  /**
   * Anxiety level
   */
  anxiety: number;

  /**
   * Optional note
   */
  note?: string;

  /**
   * Created timestamp
   */
  createdAt: string;
}
