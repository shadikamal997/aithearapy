/**
 * Session Intelligence Agent
 * 
 * This agent helps licensed therapists by providing:
 * - Session summaries
 * - Treatment suggestions  
 * - Action items
 * 
 * CRITICAL: This agent NEVER writes to session_notes directly.
 * It only creates drafts in ai_drafts for therapist review.
 */

import { Injectable, Logger } from '@nestjs/common';
import { BaseAgent, BaseAgentInput, BaseAgentResult } from '../base-agent.interface';
import {
  SYSTEM_PROMPT,
  generateSessionSummaryPrompt,
  generateTreatmentSuggestionPrompt,
  generateActionItemsPrompt,
} from './prompt';

@Injectable()
export class SessionIntelligenceAgent implements BaseAgent {
  private readonly logger = new Logger(SessionIntelligenceAgent.name);

  async run(input: BaseAgentInput): Promise<BaseAgentResult> {
    this.logger.log(`Running session intelligence for user ${input.userId}`);

    try {
      // Extract payload
      const { action, ...data } = input.payload;

      // Generate appropriate prompt based on action
      let userPrompt: string;
      switch (action) {
        case 'session-summary':
          userPrompt = generateSessionSummaryPrompt({
            transcript: data.transcript,
            sessionDuration: data.sessionDuration || 60,
            sessionType: data.sessionType || 'individual',
            therapistNotes: data.therapistNotes,
            previousSummaries: data.previousSummaries,
          });
          break;

        case 'treatment-suggestion':
          userPrompt = generateTreatmentSuggestionPrompt({
            clientHistory: data.clientHistory || '',
            currentConcerns: data.currentConcerns || '',
            therapistPreferences: data.therapistPreferences,
          });
          break;

        case 'action-items':
          userPrompt = generateActionItemsPrompt({
            sessionGoals: data.sessionGoals || [],
            clientChallenges: data.clientChallenges || [],
            previousHomework: data.previousHomework,
          });
          break;

        default:
          throw new Error(`Unknown action: ${action}`);
      }

      // MOCK RESPONSE FOR V1
      // In production, this would call OpenAI/Anthropic
      const mockContent = await this.generateMockResponse(action, userPrompt);

      // Safety check is now handled at orchestrator level

      return {
        content: mockContent,
        confidence: 0.83,
        metadata: {
          tokensUsed: mockContent.length, // Mock value
          processingTime: 1500,
        },
      };
    } catch (error) {
      this.logger.error(`Error in session intelligence agent: ${error.message}`);
      return {
        content: 'Failed to generate session intelligence output.',
        confidence: 0,
      };
    }
  }

  /**
   * Generate mock response for testing (V1)
   * In production, replace with actual LLM call
   */
  private async generateMockResponse(
    action: string,
    prompt: string,
  ): Promise<string> {
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    switch (action) {
      case 'session-summary':
        return `DRAFT SESSION SUMMARY

OVERVIEW:
The client discussed ongoing challenges with work-life balance and expressed concerns about recent stress levels. The session focused on identifying coping strategies and exploring underlying patterns.

KEY THEMES:
- Work-related stress and perfectionism
- Difficulty setting boundaries
- Self-care and prioritization

CLIENT STATEMENTS:
- Reported feeling "overwhelmed" by recent project deadlines
- Mentioned improved sleep quality compared to last session
- Expressed desire to "be better at saying no"

TREATMENT FOCUS AREAS (for consideration):
- Cognitive restructuring around perfectionism
- Boundary-setting skills training
- Stress management techniques

RECOMMENDED ACTION ITEMS:
1. Practice boundary-setting exercise (discussed in session)
2. Track daily stress levels and triggers
3. Schedule one self-care activity this week
4. Review progress on previous homework assignment

Note: This is a DRAFT for therapist review and editing.`;

      case 'treatment-suggestion':
        return `DRAFT TREATMENT SUGGESTIONS

POTENTIAL THERAPEUTIC MODALITIES:
- Cognitive Behavioral Therapy (CBT) may be appropriate for addressing thought patterns
- Mindfulness-based approaches could support stress management
- Solution-focused techniques might help with goal-setting

SUGGESTED INTERVENTIONS:
- Cognitive restructuring exercises for perfectionistic thinking
- Progressive muscle relaxation for physical stress response
- Values clarification work to support boundary-setting
- Behavioral activation for self-care engagement

AREAS FOR FURTHER ASSESSMENT:
- Detailed history of perfectionism development
- Current support system and resources
- Past coping strategies that have been effective
- Potential underlying anxiety patterns

RELEVANT CONSIDERATIONS:
- Client appears motivated for change
- Strong insight into current patterns
- May benefit from structured homework assignments
- Consider cultural factors in boundary-setting norms

Note: These are suggestions for therapist consideration. Clinical judgment determines actual treatment approach.`;

      case 'action-items':
        return `DRAFT ACTION ITEMS

1. BOUNDARY-SETTING PRACTICE
   - Choose one situation this week to practice saying "no" or setting a limit
   - Note thoughts and feelings before, during, and after
   - Bring observations to next session

2. STRESS TRACKING
   - Use mood log to rate daily stress levels (1-10)
   - Identify specific triggers when stress is high
   - Note what helps when stress decreases

3. SELF-CARE COMMITMENT
   - Schedule at least one 30-minute self-care activity
   - Plan it in advance (don't wait for "free time")
   - Reflect on any resistance or guilt that comes up

4. THOUGHT RECORD
   - Complete thought record for one perfectionistic thought
   - Practice identifying alternative perspectives
   - Review cognitive distortions discussed in session

5. REVIEW PREVIOUS HOMEWORK
   - Complete any remaining items from last session
   - Prepare to discuss what worked and what didn't

Note: Therapist will finalize these based on clinical judgment and client capacity.`;

      default:
        return 'Mock response generated for testing.';
    }
  }

  /**
   * Get suggested next actions based on request type
   */
  private getSuggestedActions(action: string): string[] {
    switch (action) {
      case 'session-summary':
        return [
          'Review and edit draft',
          'Add clinical observations',
          'Approve for inclusion in session notes',
        ];
      case 'treatment-suggestion':
        return [
          'Evaluate suggestions against client needs',
          'Consider contraindications',
          'Adapt to therapeutic approach',
        ];
      case 'action-items':
        return [
          'Assess client capacity',
          'Modify for realistic goals',
          'Discuss with client',
        ];
      default:
        return [];
    }
  }
}
