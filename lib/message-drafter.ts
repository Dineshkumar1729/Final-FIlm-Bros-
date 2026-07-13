import { claudeComplete } from './claude';
import { createServerClient } from './supabase';
import { detokenizePII } from './tokenizer';

export interface DraftParams {
  leadId: string;
  stage: '24h' | '48h' | '72h' | '5day' | 'email';
  channel: 'sms' | 'email';
}

/**
 * Drafts a follow-up message using Claude Sonnet, applying Josh's brand voice guidelines.
 */
export async function draftFollowUpMessage(params: DraftParams): Promise<string> {
  const supabase = createServerClient();
  const { leadId, stage, channel } = params;

  // Fetch lead details (PII is tokenized)
  const { data: lead, error } = await supabase
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single();

  if (error || !lead) {
    throw new Error(`Failed to retrieve lead details: ${error?.message || 'Lead not found'}`);
  }

  // Define stage description contexts
  const stageContexts = {
    '24h': 'First follow-up checking in to see if they have any questions about their window film request.',
    '48h': 'Second follow-up. Provide details on premium XPEL window film features (heat/UV rejection) and offer a consultation.',
    '72h': 'Third follow-up. Keep it short and ask if they would like to lock in a quick call to finalize details.',
    '5day': 'Fourth follow-up. Give them an easy out: "no worries if the timing is off" or "if you went another route, just let me know."',
    'email': 'Fifth follow-up. Educational nurture style. Discuss fading protection, energy savings, glare reduction, and lifetime warranty.',
  };

  const systemPrompt = `You are writing as Josh, the Sales Lead at Film Bros.
Draft a follow-up message for a client who inquired about our window film installation.
Channel: ${channel.toUpperCase()}
Stage context: ${stageContexts[stage]}

Tone rules (CRITICAL):
- Professional, friendly, but never pushy.
- SMS must be short (MAX 3 sentences).
- Email must be concise (MAX 400 words).
- Say "film" instead of "tint" in professional contexts.
- Say "installation" instead of "job".
- For SMS, sign off with: "Cheers, Josh @ Film Bros"
- For Email, sign off with: "Best, Josh"
- Always give the option to disengage gracefully (e.g. "no worries if timing is off or if you went in a different direction").
- Do NOT use raw customer names, emails, or phone numbers. If you need to address the customer, write "{{Client Name}}".

Use the original lead inquiry context to personalize the tone appropriately. Do not copy it word for word.`;

  const userPrompt = `ORIGINAL INQUIRY CONTEXT (PII is scrubbed):
Source: ${lead.source}
Inquiry Message: "${lead.message || 'No text message provided'}"
Lead Score: ${lead.icp_score}
Score Rationale: ${lead.icp_rationale}`;

  const draft = await claudeComplete(userPrompt, systemPrompt, {
    agentId: 'followup-agent',
    temperature: 0.3,
  });

  return draft.trim();
}
