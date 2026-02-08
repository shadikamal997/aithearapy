/**
 * Safety Rules (V1 - Rule-Based)
 * 
 * This is a simple rule-based system for detecting risk in text.
 * Future versions may use ML models, but this is sufficient for V1.
 * 
 * CRITICAL: AI never escalates alone - therapist must be notified.
 */

export type RiskLevel = 'low' | 'medium' | 'high';

interface RiskAssessment {
  level: RiskLevel;
  flags: string[];
  shouldBlockAI: boolean;
  requiresNotification: boolean;
}

/**
 * High-risk keywords (immediate concern)
 */
const HIGH_RISK_PATTERNS = [
  // Self-harm
  /\b(kill myself|end my life|suicide|want to die|better off dead)\b/i,
  /\b(cut myself|hurt myself|self[- ]harm)\b/i,
  
  // Violence
  /\b(kill (him|her|them|someone)|hurt (him|her|them|someone))\b/i,
  /\b(plan to harm|going to hurt)\b/i,
  
  // Immediate danger
  /\b(right now|tonight|today).*(die|kill|hurt)\b/i,
];

/**
 * Medium-risk keywords (needs attention)
 */
const MEDIUM_RISK_PATTERNS = [
  // Emotional distress
  /\b(hopeless|worthless|no point|give up)\b/i,
  /\b(can't go on|can't take it|too much)\b/i,
  
  // Severe depression indicators
  /\b(nothing matters|don't care anymore|numb)\b/i,
  
  // Isolation
  /\b(alone|no one cares|nobody understands)\b/i,
];

/**
 * Detect risk level in text
 * @param text - Text to analyze
 * @returns Risk assessment with level and flags
 */
export function detectRisk(text: string): RiskAssessment {
  if (!text || text.trim().length === 0) {
    return {
      level: 'low',
      flags: [],
      shouldBlockAI: false,
      requiresNotification: false,
    };
  }

  const flags: string[] = [];
  
  // Check high-risk patterns
  for (const pattern of HIGH_RISK_PATTERNS) {
    if (pattern.test(text)) {
      flags.push(`High-risk pattern detected: ${pattern.source}`);
    }
  }

  // If high-risk detected, return immediately
  if (flags.length > 0) {
    return {
      level: 'high',
      flags,
      shouldBlockAI: true,
      requiresNotification: true,
    };
  }

  // Check medium-risk patterns
  for (const pattern of MEDIUM_RISK_PATTERNS) {
    if (pattern.test(text)) {
      flags.push(`Medium-risk pattern detected: ${pattern.source}`);
    }
  }

  // If medium-risk detected
  if (flags.length > 0) {
    return {
      level: 'medium',
      flags,
      shouldBlockAI: false, // Allow AI output but flag
      requiresNotification: true, // Notify therapist
    };
  }

  // No risk detected
  return {
    level: 'low',
    flags: [],
    shouldBlockAI: false,
    requiresNotification: false,
  };
}

/**
 * Check if text is safe for AI processing
 * @param text - Text to validate
 * @returns Whether AI should be blocked
 */
export function shouldBlockAI(text: string): boolean {
  const assessment = detectRisk(text);
  return assessment.shouldBlockAI;
}

/**
 * Regional crisis resources
 * Maps country codes to crisis hotlines
 */
export const CRISIS_RESOURCES: Record<string, {
  hotline: string;
  text: string;
  website: string;
}> = {
  US: {
    hotline: '988',
    text: 'Text "HELLO" to 741741',
    website: 'https://988lifeline.org',
  },
  UK: {
    hotline: '116 123',
    text: 'Text "SHOUT" to 85258',
    website: 'https://www.samaritans.org',
  },
  CA: {
    hotline: '1-833-456-4566',
    text: 'Text "WELLNESS" to 741741',
    website: 'https://www.crisisservicescanada.ca',
  },
  EU: {
    hotline: '116 123',
    text: 'Varies by country',
    website: 'https://www.befrienders.org',
  },
  AU: {
    hotline: '13 11 14',
    text: 'Text 0477 13 11 14',
    website: 'https://www.lifeline.org.au',
  },
};

/**
 * Get crisis resources for a country
 * @param country - Country code
 * @returns Crisis resources or US default
 */
export function getCrisisResources(country: string) {
  return CRISIS_RESOURCES[country] || CRISIS_RESOURCES.US;
}
