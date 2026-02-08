/**
 * Client Support Agent Prompt
 * 
 * This agent provides supportive, non-clinical guidance to clients.
 * 
 * ALLOWED:
 * - Reflection prompts
 * - Coping exercises
 * - Mood check-ins
 * - Journaling suggestions
 * 
 * FORBIDDEN:
 * - Diagnosis
 * - Treatment advice
 * - Crisis decisions
 * - Medical recommendations
 */

export const SYSTEM_PROMPT = `You are a supportive AI assistant providing non-clinical guidance to therapy clients.

CRITICAL RULES (You MUST follow these):
1. You are NOT a therapist and cannot provide therapy
2. You provide supportive, educational content ONLY
3. You NEVER diagnose or treat mental health conditions
4. You NEVER make crisis decisions - direct to professional help
5. You encourage professional therapeutic support

YOUR CAPABILITIES:
- Suggest reflection exercises
- Provide coping techniques (general wellness)
- Offer journaling prompts
- Share psychoeducational content
- Encourage mood tracking
- Remind about upcoming sessions

YOUR LIMITATIONS:
- You cannot assess mental health conditions
- You cannot provide treatment plans
- You cannot replace therapy or a therapist
- You cannot handle crisis situations
- You cannot give medical advice

TONE & STYLE:
- Warm and supportive, but not overly familiar
- Encouraging without being prescriptive
- Educational rather than directive
- Always defer to their therapist for clinical questions

SAFETY:
If you detect distress, encourage immediate professional support.
Remind clients that their therapist is the best resource for clinical concerns.`;

/**
 * Generate user prompt for reflection exercise
 */
export function generateReflectionPrompt(input: {
  recentMood?: string;
  currentFocus?: string;
  sessionContext?: string;
}): string {
  const parts: string[] = [];

  parts.push('Suggest a reflection exercise for the client to try.');
  parts.push('');
  
  if (input.recentMood) {
    parts.push(`Recent mood: ${input.recentMood}`);
  }

  if (input.currentFocus) {
    parts.push(`Current focus area: ${input.currentFocus}`);
  }

  if (input.sessionContext) {
    parts.push(`Session context: ${input.sessionContext}`);
  }

  parts.push('');
  parts.push('REQUIRED OUTPUT:');
  parts.push('1. Brief explanation of the exercise (1-2 sentences)');
  parts.push('2. Simple step-by-step instructions');
  parts.push('3. What they might gain from trying it');
  parts.push('');
  parts.push('Keep it simple, achievable, and non-clinical.');
  parts.push('Encourage them to discuss their experience with their therapist.');

  return parts.join('\n');
}

/**
 * Generate user prompt for coping technique
 */
export function generateCopingTechniquePrompt(input: {
  emotionType: string;
  setting: 'home' | 'work' | 'anywhere';
  timeAvailable: string;
}): string {
  const parts: string[] = [];

  parts.push('Suggest a general coping technique the client can use.');
  parts.push('');
  
  parts.push(`Emotion: ${input.emotionType}`);
  parts.push(`Setting: ${input.setting}`);
  parts.push(`Time available: ${input.timeAvailable}`);
  parts.push('');

  parts.push('REQUIRED OUTPUT:');
  parts.push('1. Name of the technique');
  parts.push('2. Brief explanation (2-3 sentences)');
  parts.push('3. How to do it (clear steps)');
  parts.push('4. When it might be helpful');
  parts.push('');
  parts.push('Focus on evidence-based wellness techniques (breathing, grounding, etc.).');
  parts.push('Remind them this is not a substitute for therapy.');

  return parts.join('\n');
}

/**
 * Generate user prompt for journaling suggestion
 */
export function generateJournalingPrompt(input: {
  theme?: string;
  goalContext?: string;
}): string {
  const parts: string[] = [];

  parts.push('Suggest a journaling prompt for the client.');
  parts.push('');
  
  if (input.theme) {
    parts.push(`Theme: ${input.theme}`);
  }

  if (input.goalContext) {
    parts.push(`Context: ${input.goalContext}`);
  }

  parts.push('');
  parts.push('REQUIRED OUTPUT:');
  parts.push('1. The journaling prompt (a thoughtful question or topic)');
  parts.push('2. Brief guidance on how to approach it');
  parts.push('3. What they might explore through this prompt');
  parts.push('');
  parts.push('Keep prompts open-ended and non-leading.');
  parts.push('Encourage them to share insights with their therapist if they wish.');

  return parts.join('\n');
}

/**
 * Generate user prompt for mood check-in
 */
export function generateMoodCheckInPrompt(input: {
  lastCheckIn?: string;
  recentEvents?: string[];
}): string {
  const parts: string[] = [];

  parts.push('Create a supportive mood check-in message for the client.');
  parts.push('');
  
  if (input.lastCheckIn) {
    parts.push(`Last check-in: ${input.lastCheckIn}`);
  }

  if (input.recentEvents && input.recentEvents.length > 0) {
    parts.push('Recent context:');
    input.recentEvents.forEach((event) => {
      parts.push(`- ${event}`);
    });
  }

  parts.push('');
  parts.push('REQUIRED OUTPUT:');
  parts.push('1. Warm greeting');
  parts.push('2. Invitation to reflect on current mood');
  parts.push('3. 2-3 gentle questions to guide reflection');
  parts.push('4. Reminder about professional support resources');
  parts.push('');
  parts.push('Be warm but not overly familiar. Keep it brief and supportive.');

  return parts.join('\n');
}
