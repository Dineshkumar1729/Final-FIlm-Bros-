import Anthropic from '@anthropic-ai/sdk';
import crypto from 'crypto';
import { logAction } from './audit';

export class ClaudeAPIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClaudeAPIError';
  }
}

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || '',
});

// Helper for generating payload hash
function getPayloadHash(payload: string): string {
  return crypto.createHash('sha256').update(payload).digest('hex');
}

// Helper to delay execution
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface ClaudeOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  agentId?: string;
}

export async function claudeComplete(
  prompt: string,
  systemPrompt: string,
  options: ClaudeOptions = {}
): Promise<string> {
  const model = options.model || 'claude-sonnet-4-20250514';
  const temperature = options.temperature ?? 0.2;
  const maxTokens = options.maxTokens ?? 4000;
  const agentId = options.agentId || 'system';

  const payload = JSON.stringify({ prompt, systemPrompt, model, temperature, maxTokens });
  const payloadHash = getPayloadHash(payload);

  let attempts = 0;
  const maxAttempts = 3;
  let delayTime = 1000; // start with 1 second delay

  while (attempts < maxAttempts) {
    try {
      attempts++;
      
      // Log the start of the LLM call (fire-and-forget)
      logAction({
        agentId,
        actionType: 'llm_call_start',
        recordId: null,
        recordTable: null,
        payloadHash,
        actor: 'agent',
        outcome: `Attempt ${attempts}`,
        errorMessage: null,
      });

      const response = await anthropic.messages.create({
        model,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature,
      });

      const contentText = response.content[0]?.type === 'text' ? response.content[0].text : '';

      // Log success (fire-and-forget)
      logAction({
        agentId,
        actionType: 'llm_call_success',
        recordId: null,
        recordTable: null,
        payloadHash,
        actor: 'agent',
        outcome: `Generated ${contentText.length} chars`,
        errorMessage: null,
      });

      return contentText;
    } catch (error: any) {
      // Check for rate limit (429) or network issue
      const isRateLimit = error.status === 429 || error.message?.includes('rate limit');
      
      logAction({
        agentId,
        actionType: 'llm_call_retry',
        recordId: null,
        recordTable: null,
        payloadHash,
        actor: 'agent',
        outcome: `Attempt ${attempts} failed. Is rate limit: ${isRateLimit}`,
        errorMessage: error.message || String(error),
      });

      if (isRateLimit && attempts < maxAttempts) {
        await wait(delayTime);
        delayTime *= 2; // exponential backoff
      } else if (attempts >= maxAttempts) {
        // Exceeded retries, attempt fallback to GPT-4o if available
        if (process.env.OPENAI_API_KEY) {
          try {
            logAction({
              agentId,
              actionType: 'llm_call_fallback_start',
              recordId: null,
              recordTable: null,
              payloadHash,
              actor: 'agent',
              outcome: 'Attempting OpenAI fallback',
              errorMessage: null,
            });

            const fallbackResponse = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
              },
              body: JSON.stringify({
                model: 'gpt-4o',
                messages: [
                  { role: 'system', content: systemPrompt },
                  { role: 'user', content: prompt },
                ],
                temperature,
                max_tokens: maxTokens,
              }),
            });

            if (!fallbackResponse.ok) {
              const errBody = await fallbackResponse.text();
              throw new Error(`OpenAI API returned status ${fallbackResponse.status}: ${errBody}`);
            }

            const data = await fallbackResponse.json();
            const contentText = data.choices[0]?.message?.content || '';

            logAction({
              agentId,
              actionType: 'llm_call_fallback_success',
              recordId: null,
              recordTable: null,
              payloadHash,
              actor: 'agent',
              outcome: `OpenAI Fallback Generated ${contentText.length} chars`,
              errorMessage: null,
            });

            return contentText;
          } catch (fallbackError: any) {
            logAction({
              agentId,
              actionType: 'llm_call_failure',
              recordId: null,
              recordTable: null,
              payloadHash,
              actor: 'agent',
              outcome: 'All retry and fallback channels failed',
              errorMessage: fallbackError.message || String(fallbackError),
            });
            throw new ClaudeAPIError(`Claude call failed: ${error.message}. OpenAI Fallback also failed: ${fallbackError.message}`);
          }
        }

        // No fallback key, throw error
        logAction({
          agentId,
          actionType: 'llm_call_failure',
          recordId: null,
          recordTable: null,
          payloadHash,
          actor: 'agent',
          outcome: 'All retries exhausted. No fallback configured.',
          errorMessage: error.message || String(error),
        });
        throw new ClaudeAPIError(`Claude API failed after ${maxAttempts} attempts. Error: ${error.message}`);
      } else {
        // Non-rate limit error, throw immediately (e.g. invalid key, validation)
        throw new ClaudeAPIError(`Claude API non-retryable error: ${error.message}`);
      }
    }
  }

  throw new ClaudeAPIError('Claude API execution fell through unexpected loop.');
}
