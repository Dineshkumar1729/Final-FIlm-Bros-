import { createServerClient } from './supabase';
import { SDRProspect } from '../types/db';

const DECISION_MAKERS = [
  'owner',
  'ceo',
  'gm',
  'general manager',
  'president',
  'founder',
  'facilities',
  'facilities manager',
  'operations',
  'operations manager',
  'property manager',
  'facilities director',
  'building manager',
];

const RELEVANT_INDUSTRIES = [
  'real estate',
  'retail',
  'automotive',
  'hospitality',
  'logistics',
  'commercial',
  'office',
  'warehouse',
  'restaurant',
  'school',
  'dealership',
];

/**
 * Verifies if there is a legitimate interest and consent basis for cold B2B outreach under CASL.
 * Returns true if compliant, false otherwise.
 */
export async function verifyConsentBasis(prospect: SDRProspect): Promise<boolean> {
  const supabase = createServerClient();

  // 1. HARD BLOCK: Check prospect status
  if (prospect.status === 'opted_out') {
    return false;
  }

  // 2. HARD BLOCK: Individual residential check (requires business name)
  if (!prospect.business_name || prospect.business_name.trim() === '') {
    return false;
  }

  // 3. HARD BLOCK: Check Opt-Out Registry
  // Check if phone or email token is in opt_out_registry
  const tokensToCheck = [prospect.contact_email_token, prospect.contact_phone_token].filter(Boolean) as string[];
  if (tokensToCheck.length > 0) {
    const { data: optOutMatch, error: optOutError } = await supabase
      .from('opt_out_registry')
      .select('id')
      .in('identifier_value', tokensToCheck)
      .limit(1);

    if (optOutError) {
      console.error('CASL checking: Opt-out registry query error:', optOutError);
    }

    if (optOutMatch && optOutMatch.length > 0) {
      return false; // Hard blocked!
    }
  }

  // 4. B2B CASL Criteria (legitimate interest exception checks)
  // (a) Must have a business context (checked above)
  
  // (b) Contact title matches decision maker
  const title = (prospect.contact_title || '').toLowerCase().trim();
  const isDecisionMaker = DECISION_MAKERS.some((dm) => title.includes(dm) || dm.includes(title));
  if (!isDecisionMaker) {
    return false;
  }

  // (c) Film Bros service is directly relevant to business type
  // Check industry context or title relevance (e.g. Facilities/Property/Auto is always relevant)
  const isRelevantTitle = title.includes('facilities') || title.includes('property') || title.includes('building');
  const isRelevantSignal = RELEVANT_INDUSTRIES.some((ind) => 
    (prospect.signal_text || '').toLowerCase().includes(ind) || 
    (prospect.business_name || '').toLowerCase().includes(ind)
  );

  if (!isRelevantTitle && !isRelevantSignal) {
    return false;
  }

  // (d) Must have at least one positive signal
  if (!prospect.signal_text || prospect.signal_text.trim() === '') {
    return false;
  }

  // Log consent check decision to casl_consent_log (agent_actions)
  await supabase.from('agent_actions').insert({
    agent_id: 'casl-verifier',
    action_type: 'casl_consent_verified',
    record_id: prospect.id,
    record_table: 'sdr_prospects',
    actor: 'agent',
    outcome: `CASL Consent APPROVED for ${prospect.business_name} (${prospect.contact_title})`,
  });

  return true;
}
