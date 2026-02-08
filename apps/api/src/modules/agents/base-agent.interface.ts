/**
 * Base Agent Interface
 * 
 * NON-NEGOTIABLE CONTRACT
 * Every agent must implement this.
 * 
 * Why this matters:
 * - Enforces consistent structure
 * - Makes testing easier
 * - Enables orchestrator routing
 * - Ensures logging works
 */

export interface BaseAgentInput {
  /** User triggering the agent */
  userId: string;

  /** User's country (for regional compliance) */
  country: string;

  /** Agent-specific payload */
  payload: any;
}

export interface BaseAgentResult {
  /** AI-generated content (DRAFT) */
  content: string;

  /** Confidence score (0-1) */
  confidence: number;

  /** Optional metadata */
  metadata?: {
    tokensUsed?: number;
    processingTime?: number;
    warnings?: string[];
  };
}

/**
 * Base Agent Interface
 * 
 * Every agent must implement run()
 */
export interface BaseAgent {
  run(input: BaseAgentInput): Promise<BaseAgentResult>;
}

/**
 * Agent Types
 */
export type AgentType = 'session-intelligence' | 'client-support';

/**
 * Agent Capabilities
 */
export interface AgentCapabilities {
  name: AgentType;
  description: string;
  requiredRole: 'THERAPIST' | 'CLIENT' | 'ANY';
  maxTokens: number;
  temperature: number;
  costTier: 'low' | 'medium' | 'high';
}
