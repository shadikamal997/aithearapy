/**
 * Client Support Agent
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
 */

import { Injectable, Logger } from '@nestjs/common';
import { BaseAgent, BaseAgentInput, BaseAgentResult } from '../base-agent.interface';
import {
  SYSTEM_PROMPT,
  generateReflectionPrompt,
  generateCopingTechniquePrompt,
  generateJournalingPrompt,
  generateMoodCheckInPrompt,
} from './prompt';

@Injectable()
export class ClientSupportAgent implements BaseAgent {
  private readonly logger = new Logger(ClientSupportAgent.name);

  async run(input: BaseAgentInput): Promise<BaseAgentResult> {
    this.logger.log(`Running client support for user ${input.userId}`);

    try {
      // Extract payload
      const { action, ...data } = input.payload;

      // Generate appropriate prompt based on action
      let userPrompt: string;
      switch (action) {
        case 'reflection':
          userPrompt = generateReflectionPrompt({
            recentMood: data.recentMood,
            currentFocus: data.currentFocus,
            sessionContext: data.sessionContext,
          });
          break;

        case 'coping-technique':
          userPrompt = generateCopingTechniquePrompt({
            emotionType: data.emotionType || 'stress',
            setting: data.setting || 'anywhere',
            timeAvailable: data.timeAvailable || '5 minutes',
          });
          break;

        case 'journaling':
          userPrompt = generateJournalingPrompt({
            theme: data.theme,
            goalContext: data.goalContext,
          });
          break;

        case 'mood-check-in':
          userPrompt = generateMoodCheckInPrompt({
            lastCheckIn: data.lastCheckIn,
            recentEvents: data.recentEvents,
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
        confidence: 0.6,
        metadata: {
          tokensUsed: mockContent.length, // Mock value
          processingTime: 800,
        },
      };
    } catch (error) {
      this.logger.error(`Error in client support agent: ${error.message}`);
      return {
        content: 'Failed to generate client support output.',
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
    await new Promise((resolve) => setTimeout(resolve, 800));

    switch (action) {
      case 'reflection':
        return `REFLECTION EXERCISE: Notice and Name

This simple exercise helps you build awareness of your inner experience in a gentle, non-judgmental way.

HOW TO DO IT:
1. Find a comfortable position and take three slow breaths
2. Notice what you're feeling right now - physically and emotionally
3. Name the sensations: "I notice tension in my shoulders" or "I feel curious"
4. Simply observe without trying to change anything
5. Continue for 2-3 minutes, returning to your breath when you drift

WHAT YOU MIGHT GAIN:
This practice can help you develop a more curious, accepting relationship with your inner experience. Over time, noticing and naming can create space between you and difficult feelings.

Remember, this is not a substitute for therapy. Feel free to discuss your experience with your therapist in your next session.`;

      case 'coping-technique':
        return `COPING TECHNIQUE: 5-4-3-2-1 Grounding

This is an evidence-based grounding technique that uses your five senses to bring you back to the present moment. It's particularly helpful when you're feeling anxious, overwhelmed, or disconnected.

HOW TO DO IT:
1. LOOK: Identify 5 things you can see around you
2. TOUCH: Notice 4 things you can physically feel (texture, temperature)
3. HEAR: Listen for 3 sounds in your environment
4. SMELL: Identify 2 scents (or two you like)
5. TASTE: Notice 1 thing you can taste (or imagine a favorite taste)

Go slowly through each sense. Really focus on each observation.

WHEN IT MIGHT HELP:
- When you're feeling overwhelmed or anxious
- During a panic attack
- When you're caught in worry loops
- Any time you need to come back to the present

This technique is part of general wellness practices. If you're experiencing frequent distress, please discuss it with your therapist.`;

      case 'journaling':
        return `JOURNALING PROMPT: Your Inner Compass

Think about a recent decision or situation where you felt uncertain about what to do.

REFLECT ON:
- What did your "gut feeling" tell you?
- What did your logical mind say?
- Were they aligned or in conflict?
- What values were at play in this situation?
- If you made a choice, how did it feel afterward?

HOW TO APPROACH IT:
Write freely without editing yourself. This isn't about right or wrong answers - it's about exploring your inner wisdom and understanding what guides you.

You might discover patterns in how you make decisions, or gain clarity about what matters most to you. There's no minimum or maximum length - write what feels right.

WHAT YOU MIGHT EXPLORE:
This prompt can help you tune into your intuition and values. Understanding your internal compass can guide future decisions and help you feel more confident in your choices.

Feel free to share insights with your therapist if you'd like to explore these patterns further.`;

      case 'mood-check-in':
        return `Hello! I hope you're doing well.

I wanted to check in and see how you're feeling today. Taking a moment to pause and reflect on your mood can be a valuable practice for self-awareness.

REFLECTION QUESTIONS:
- How would you rate your mood right now on a scale of 1-10?
- What emotions are present for you today?
- Is there anything specific influencing how you feel?

Remember, all feelings are valid - whether you're having a great day or a challenging one. Checking in with yourself regularly can help you notice patterns and honor your emotional experience.

If you're experiencing distress or crisis, please reach out to your therapist or contact a crisis support line. You can always use the crisis resources available in the app.

Your next session with your therapist is a great opportunity to discuss how you've been feeling and what support might be helpful.

Take care of yourself! 🌱`;

      default:
        return 'Mock response generated for testing.';
    }
  }
}
