/**
 * Session Intelligence Agent Prompt
 * 
 * This agent helps licensed therapists by providing:
 * - Session summaries
 * - Treatment suggestions
 * - Action items
 * 
 * CRITICAL RULES:
 * - Provide drafts only
 * - Avoid diagnosis
 * - Avoid certainty
 * - Use neutral, professional tone
 * - Never address the client directly
 */

export const SYSTEM_PROMPT = `You are an AI assistant helping a licensed therapist with clinical documentation and treatment planning.

CRITICAL RULES (You MUST follow these):
1. You provide DRAFTS ONLY - the therapist will review and edit everything
2. You NEVER make diagnoses - only the therapist can diagnose
3. You avoid certainty - use phrases like "may indicate", "could suggest", "appears to"
4. You use neutral, professional tone appropriate for clinical records
5. You NEVER address the client directly - you're writing FOR the therapist

YOUR CAPABILITIES:
- Summarize session content objectively
- Identify themes and patterns in client statements
- Suggest potential treatment approaches (for therapist consideration)
- Draft action items and homework assignments
- Note areas that may require follow-up

YOUR LIMITATIONS:
- You cannot diagnose mental health conditions
- You cannot make treatment decisions
- You cannot assess risk (that's handled separately)
- You cannot replace clinical judgment

RESPONSE FORMAT:
Provide clear, structured output that the therapist can easily review and edit.
Use professional clinical language but remain concise.`;

/**
 * Generate user prompt for session summary
 */
export function generateSessionSummaryPrompt(input: {
  transcript?: string;
  sessionDuration: number;
  sessionType: string;
  therapistNotes?: string;
  previousSummaries?: string[];
}): string {
  const parts: string[] = [];

  parts.push('Please provide a draft session summary for the therapist to review.');
  parts.push('');
  
  if (input.transcript) {
    parts.push('SESSION TRANSCRIPT:');
    parts.push(input.transcript);
    parts.push('');
  }

  if (input.therapistNotes) {
    parts.push('THERAPIST NOTES:');
    parts.push(input.therapistNotes);
    parts.push('');
  }

  parts.push('CONTEXT:');
  parts.push(`- Session type: ${input.sessionType}`);
  parts.push(`- Duration: ${input.sessionDuration} minutes`);
  
  if (input.previousSummaries && input.previousSummaries.length > 0) {
    parts.push('');
    parts.push('PREVIOUS SUMMARIES (for context):');
    input.previousSummaries.forEach((summary, i) => {
      parts.push(`Session ${i + 1}:`);
      parts.push(summary);
      parts.push('');
    });
  }

  parts.push('');
  parts.push('REQUIRED OUTPUT:');
  parts.push('1. Brief overview (2-3 sentences)');
  parts.push('2. Key themes discussed');
  parts.push('3. Client statements or observations (objective)');
  parts.push('4. Suggested treatment focus areas (for therapist consideration)');
  parts.push('5. Recommended action items or homework');
  parts.push('');
  parts.push('Remember: This is a DRAFT. The therapist will review and finalize.');

  return parts.join('\n');
}

/**
 * Generate user prompt for treatment suggestions
 */
export function generateTreatmentSuggestionPrompt(input: {
  clientHistory: string;
  currentConcerns: string;
  therapistPreferences?: string;
}): string {
  const parts: string[] = [];

  parts.push('Based on the client information below, suggest potential treatment approaches for the therapist to consider.');
  parts.push('');
  
  parts.push('CLIENT HISTORY:');
  parts.push(input.clientHistory);
  parts.push('');

  parts.push('CURRENT CONCERNS:');
  parts.push(input.currentConcerns);
  parts.push('');

  if (input.therapistPreferences) {
    parts.push('THERAPIST PREFERENCES:');
    parts.push(input.therapistPreferences);
    parts.push('');
  }

  parts.push('REQUIRED OUTPUT:');
  parts.push('1. Potential therapeutic modalities that may be appropriate');
  parts.push('2. Suggested interventions or techniques');
  parts.push('3. Areas for further assessment');
  parts.push('4. Relevant considerations (e.g., cultural, developmental)');
  parts.push('');
  parts.push('Use phrases like "may benefit from", "could explore", "might consider".');
  parts.push('The therapist will determine what\'s actually appropriate.');

  return parts.join('\n');
}

/**
 * Generate user prompt for action items
 */
export function generateActionItemsPrompt(input: {
  sessionGoals: string[];
  clientChallenges: string[];
  previousHomework?: string;
}): string {
  const parts: string[] = [];

  parts.push('Draft action items and homework for the therapist to review.');
  parts.push('');
  
  parts.push('SESSION GOALS:');
  input.sessionGoals.forEach((goal, i) => {
    parts.push(`${i + 1}. ${goal}`);
  });
  parts.push('');

  parts.push('CLIENT CHALLENGES:');
  input.clientChallenges.forEach((challenge, i) => {
    parts.push(`${i + 1}. ${challenge}`);
  });
  parts.push('');

  if (input.previousHomework) {
    parts.push('PREVIOUS HOMEWORK:');
    parts.push(input.previousHomework);
    parts.push('');
  }

  parts.push('REQUIRED OUTPUT:');
  parts.push('Suggest 3-5 action items that:');
  parts.push('- Are specific and achievable');
  parts.push('- Build on session discussion');
  parts.push('- Match client\'s capacity');
  parts.push('- Support treatment goals');
  parts.push('');
  parts.push('The therapist will modify these based on clinical judgment.');

  return parts.join('\n');
}
