/**
 * Risk Levels - Shared Contract
 * 
 * SAFETY PRINCIPLE: AI detects → Humans decide → System supports
 * 
 * CRITICAL:
 * - AI NEVER escalates externally
 * - AI NEVER does "crisis counseling"
 * - Therapist ALWAYS remains in control
 */

export enum RiskLevel {
  /** Normal emotional language - Continue normally */
  LOW = 'low',
  
  /** Distress indicators - Flag therapist for review */
  MEDIUM = 'medium',
  
  /** Self-harm or danger language - Block AI + alert therapist */
  HIGH = 'high',
}

/**
 * Flag source types
 */
export enum FlagSource {
  /** Detected by AI safety rules */
  AI = 'ai',
  
  /** Manually flagged by therapist */
  THERAPIST = 'therapist',
  
  /** System-detected (e.g., multiple failed attempts) */
  SYSTEM = 'system',
}

/**
 * Safety flag interface
 */
export interface SafetyFlagData {
  clientId: string;
  level: RiskLevel;
  source: FlagSource;
  note?: string;
  detectedText?: string;
  sessionId?: string;
}
