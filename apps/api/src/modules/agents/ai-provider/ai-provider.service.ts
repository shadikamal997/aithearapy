/**
 * AI Provider Service
 * 
 * THE ONLY place that knows about the LLM SDK.
 * This abstraction makes it easy to:
 * - Swap providers (OpenAI → Anthropic)
 * - Add fallbacks
 * - Control costs centrally
 * - Mock for testing
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiGenerateOptions,
  AiGenerateResult,
  AiProviderConfig,
} from './ai.types';

@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);
  private readonly config: AiProviderConfig;

  constructor(private configService: ConfigService) {
    this.config = {
      provider: this.configService.get('AI_PROVIDER', 'mock') as any,
      apiKey: this.configService.get('OPENAI_API_KEY'),
      model: this.configService.get('AI_MODEL', 'gpt-4o-mini'),
      timeout: 30000,
    };

    this.logger.log(
      `AI Provider initialized: ${this.config.provider} (${this.config.model})`,
    );
  }

  /**
   * Generate text from LLM
   * 
   * This is the ONLY method agents use.
   * Everything routes through here.
   */
  async generate(
    prompt: string,
    options?: AiGenerateOptions,
  ): Promise<AiGenerateResult> {
    const startTime = Date.now();

    try {
      // For MVP: Mock provider (no real API calls yet)
      if (this.config.provider === 'mock') {
        return this.mockGenerate(prompt, options);
      }

      // For production: Add real OpenAI/Anthropic calls here
      // Example:
      // const response = await openai.chat.completions.create({
      //   model: this.config.model,
      //   messages: [{ role: 'user', content: prompt }],
      //   max_tokens: options?.maxTokens || 500,
      //   temperature: options?.temperature || 0.7,
      // });

      throw new Error('Real AI provider not yet configured');
    } catch (error) {
      this.logger.error('AI generation failed', error.stack);
      throw error;
    } finally {
      const duration = Date.now() - startTime;
      this.logger.debug(`AI generation took ${duration}ms`);
    }
  }

  /**
   * Mock provider for development
   * 
   * Returns realistic fake responses.
   * Useful for:
   * - Local development without API keys
   * - Testing approval workflow
   * - Demo mode
   */
  private async mockGenerate(
    prompt: string,
    options?: AiGenerateOptions,
  ): Promise<AiGenerateResult> {
    // Simulate API latency
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Detect agent type from prompt
    const isSessionAgent = prompt.includes('licensed therapist');
    const isClientAgent = prompt.includes('supportive assistant');

    let mockText: string;

    if (isSessionAgent) {
      mockText = this.mockSessionIntelligenceOutput(prompt);
    } else if (isClientAgent) {
      mockText = this.mockClientSupportOutput(prompt);
    } else {
      mockText = '[MOCK AI RESPONSE]\n\n' + prompt.substring(0, 100);
    }

    return {
      text: mockText,
      tokensUsed: mockText.length / 4, // Rough estimate
      finishReason: 'stop',
      model: 'mock-gpt-4',
    };
  }

  /**
   * Mock session intelligence output
   */
  private mockSessionIntelligenceOutput(prompt: string): string {
    return `**Session Summary (DRAFT)**

Client presented with concerns about work-related stress and sleep difficulties. Discussed coping strategies including establishing bedtime routine and boundary-setting at work.

**Key Themes:**
- Work-life balance challenges
- Sleep hygiene concerns
- Stress management techniques

**Clinical Observations:**
Client demonstrated good insight and engagement. Reports gradual improvement in anxiety symptoms since previous session.

**Recommendations for Next Session:**
- Follow up on sleep routine implementation
- Explore additional stress management tools
- Continue monitoring mood patterns

*Note: This is an AI-generated draft requiring therapist review and approval.*`;
  }

  /**
   * Mock client support output
   */
  private mockClientSupportOutput(prompt: string): string {
    return `I understand you're going through a difficult time. It's really positive that you're reaching out and staying connected with your therapy process.

Remember that what you're feeling is valid, and your therapist is here to support you. If you're experiencing intense feelings between sessions, please don't hesitate to contact your therapist directly.

In the meantime, some things that might help:
- Practice the breathing exercises from your last session
- Write in your journal to process feelings
- Reach out to trusted friends or family
- Maintain your daily routine as much as possible

You're taking important steps by being here.

*Note: I'm not a therapist. If you need immediate support, please contact your therapist or a crisis helpline.*`;
  }

  /**
   * Check if provider is configured
   */
  isConfigured(): boolean {
    if (this.config.provider === 'mock') return true;
    return !!this.config.apiKey;
  }

  /**
   * Get current provider info
   */
  getProviderInfo() {
    return {
      provider: this.config.provider,
      model: this.config.model,
      configured: this.isConfigured(),
    };
  }
}
