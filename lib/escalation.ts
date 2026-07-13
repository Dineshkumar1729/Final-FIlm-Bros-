import { claudeComplete } from './claude';

export type InboundClassification = 'REPLY' | 'ESCALATE' | 'UNSUBSCRIBE';

export interface ClassificationResult {
  category: InboundClassification;
  rationale: string;
}

/**
 * Classifies an inbound message using Claude Sonnet.
 * Safely handles customer replies without exposing original phone numbers.
 */
export async function classifyInboundMessage(messageText: string): Promise<ClassificationResult> {
  const systemPrompt = `You are the inbound message classifier for Film Bros.
Your job is to analyze an incoming SMS message and categorize it into one of three classifications:

1. UNSUBSCRIBE: The user explicitly requests to stop receiving messages, opt out, or remove their number.
   Keywords/Phrases: "stop", "unsubscribe", "remove me", "quit", "dont text me", "opt out".
2. ESCALATE: The user shows anger, frustration, requests to speak to a manager, has complaints, or raises a severe issue.
   Keywords/Phrases: "refund", "overcharged", "terrible", "lawsuit", "speak to manager", "scam", "how much exactly".
3. REPLY: Standard questions, comments, quote requests, scheduling responses, or benign messages.
   Keywords/Phrases: "how much is it?", "can we do Saturday?", "send details", "interested".

You MUST reply strictly in JSON format:
{
  "category": "UNSUBSCRIBE" | "ESCALATE" | "REPLY",
  "rationale": "Brief explanation of why this category was selected"
}`;

  try {
    const responseText = await claudeComplete(`Message: "${messageText}"`, systemPrompt, {
      agentId: 'escalation-classifier',
      temperature: 0.1,
    });

    let result;
    try {
      result = JSON.parse(responseText.trim());
    } catch {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Failed to parse JSON response');
      }
    }

    return {
      category: result.category || 'REPLY',
      rationale: result.rationale || 'Defaulted classification',
    };
  } catch (err) {
    console.error('Classification error, defaulting to REPLY:', err);
    return {
      category: 'REPLY',
      rationale: 'Failed to classify message due to exception, defaulting to REPLY to stop sequences safely.',
    };
  }
}
