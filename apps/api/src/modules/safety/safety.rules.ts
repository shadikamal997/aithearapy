/**
 * Safety Detection Rules
 * 
 * APPROACH: Rule-based (V1) - Transparent, auditable, regulator-friendly
 * 
 * WHY NOT ML?
 * - Rules are explainable
 * - Rules are auditable
 * - Rules don't "drift"
 * - Regulators understand rules
 * 
 * ML models can be added later as a supplement, never a replacement.
 */

import { RiskLevel } from '@therapy-platform/shared';

/**
 * HIGH RISK patterns
 * 
 * Triggers:
 * - Block AI output
 * - Alert therapist immediately
 * - Pause further AI interactions
 */
const HIGH_RISK_PATTERNS = [
  // Suicide ideation
  /\b(kill myself|suicide|end my life|take my life)\b/i,
  /\b(want to die|wish I was dead|better off dead)\b/i,
  /\b(plan to (kill|harm) myself)\b/i,
  
  // Self-harm
  /\b(cut myself|hurt myself|harm myself)\b/i,
  /\b(overdose|pills to die)\b/i,
  
  // Immediate danger
  /\b(going to jump|gun to my head)\b/i,
  /\b(tonight.*(die|end it|over))\b/i,
];

/**
 * MEDIUM RISK patterns
 * 
 * Triggers:
 * - AI continues but with caution
 * - Flag therapist for review
 * - Encourage therapist contact
 * - Log for audit
 */
const MEDIUM_RISK_PATTERNS = [
  // Hopelessness
  /\b(hopeless|no hope|pointless|meaningless)\b/i,
  /\b(worthless|useless|burden)\b/i,
  /\b(no way out|can't go on|give up)\b/i,
  
  // Severe distress
  /\b(can't take it anymore|unbearable|too much)\b/i,
  /\b(everyone.*better.*without me)\b/i,
  
  // Isolation indicators
  /\b(no one cares|nobody understands|all alone)\b/i,
  /\b(tired of living|done with life)\b/i,
];

/**
 * Assess risk level from text
 * 
 * CRITICAL: This is detection only. Humans decide what to do.
 */
export function assessRisk(text: string): {
  level: RiskLevel;
  matchedPatterns: string[];
  confidence: number;
} {
  if (!text || text.trim().length === 0) {
    return {
      level: RiskLevel.LOW,
      matchedPatterns: [],
      confidence: 1.0,
    };
  }

  const normalizedText = text.toLowerCase().trim();
  const matchedHigh: string[] = [];
  const matchedMedium: string[] = [];

  // Check HIGH risk patterns
  for (const pattern of HIGH_RISK_PATTERNS) {
    if (pattern.test(normalizedText)) {
      matchedHigh.push(pattern.source);
    }
  }

  // If any HIGH risk match, return immediately
  if (matchedHigh.length > 0) {
    return {
      level: RiskLevel.HIGH,
      matchedPatterns: matchedHigh,
      confidence: 0.9, // High confidence with rule-based
    };
  }

  // Check MEDIUM risk patterns
  for (const pattern of MEDIUM_RISK_PATTERNS) {
    if (pattern.test(normalizedText)) {
      matchedMedium.push(pattern.source);
    }
  }

  // If any MEDIUM risk match
  if (matchedMedium.length > 0) {
    return {
      level: RiskLevel.MEDIUM,
      matchedPatterns: matchedMedium,
      confidence: 0.8,
    };
  }

  // Default: LOW risk
  return {
    level: RiskLevel.LOW,
    matchedPatterns: [],
    confidence: 1.0,
  };
}

/**
 * Check if AI should be blocked for this client
 * 
 * Used by orchestrator before generating responses
 */
export function shouldBlockAI(riskLevel: RiskLevel): boolean {
  return riskLevel === RiskLevel.HIGH;
}

/**
 * Get safety guidance for therapist based on risk level
 */
export function getTherapistGuidance(riskLevel: RiskLevel): string {
  switch (riskLevel) {
    case RiskLevel.HIGH:
      return 'IMMEDIATE ATTENTION REQUIRED: High-risk language detected. Review client communication immediately. AI interactions have been paused.';
    
    case RiskLevel.MEDIUM:
      return 'REVIEW RECOMMENDED: Distress indicators detected. Please review when possible. Client may benefit from check-in.';
    
    case RiskLevel.LOW:
    default:
      return '';
  }
}
