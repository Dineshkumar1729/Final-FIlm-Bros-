import { claudeComplete } from './claude';
import { scrubTextPII } from './tokenizer';
import { ReactivationCandidate } from '../types/db';

export interface ReactivationDraft {
  sms_draft: string;
  email_subject: string;
  email_body: string;
}

/**
 * Generates a personalized reactivation outreach draft (SMS + Email) using Claude Sonnet.
 * Adheres strictly to personalization and size constraints.
 */
export async function draftReactivationMessage(candidate: ReactivationCandidate): Promise<ReactivationDraft> {
  const scrubbedNotes = await scrubTextPII(candidate.job_notes || '');

  // Extract month/year from last_job_date
  let formattedDate = 'some time ago';
  if (candidate.last_job_date) {
    const d = new Date(candidate.last_job_date);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    formattedDate = `${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  const signalsStr = JSON.stringify(candidate.signals || []);

  const systemPrompt = `You are Josh, the Sales Lead at Film Bros. Write a personalized reactivation outreach draft (SMS and Email) for a past client based on their job history and a detected reactivation trigger.

Personalization rules (MANDATORY):
1. You MUST include at least 2 client-specific facts.
2. You MUST reference the original film type: "Your last Film Bros installation was [film_type]" (where [film_type] matches candidate's film_type).
3. You MUST reference the exact install date: "back in [month year]" (using the provided date: "${formattedDate}").
4. You MUST reference the detected signal specifically (e.g., seasonal weather, local building projects, company expansion).
5. FORBIDDEN: Do NOT write "It's been a while" or "Checking in" without specific details.
6. Addressing the customer: Use "{{Client Name}}" instead of their actual name to prevent PII exposure to external engines.

Length Constraints:
- sms_draft: MAX 160 characters.
- email_subject: MAX 60 characters.
- email_body: MAX 150 words.

Your response must be in strict JSON format:
{
  "sms_draft": "SMS text under 160 chars",
  "email_subject": "Subject under 60 chars",
  "email_body": "Body text under 150 words"
}`;

  const userPrompt = `CANDIDATE HISTORY:
Company Name: ${candidate.company_name || 'Individual Residential'}
Original Film Type: ${candidate.film_type || 'XPEL Sun Control Film'}
Original Install Date: ${formattedDate}
Square Footage: ${candidate.sq_footage || 'unspecified'} sq ft
Original Job Notes (Scrubbed): "${scrubbedNotes}"
Detected Reactivation Signals: ${signalsStr}`;

  const responseText = await claudeComplete(userPrompt, systemPrompt, {
    agentId: 'wake500-agent',
    temperature: 0.3,
  });

  try {
    const result = JSON.parse(responseText.trim());
    return {
      sms_draft: result.sms_draft || '',
      email_subject: result.email_subject || '',
      email_body: result.email_body || '',
    };
  } catch {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        sms_draft: parsed.sms_draft || '',
        email_subject: parsed.email_subject || '',
        email_body: parsed.email_body || '',
      };
    }
    throw new Error(`Failed to parse Claude reactivation JSON: ${responseText}`);
  }
}
