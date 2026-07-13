import { createServerClient } from '../../../lib/supabase';
import { tokenizePII } from '../../../lib/tokenizer';

export interface ProspectPayload {
  source: 'permits' | 'places' | 'apollo' | 'news' | 'loopnet' | 'mpac' | 'past_client' | 'competitive';
  businessName: string;
  address: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactTitle?: string;
  signalText: string;
}

/**
 * Saves a discovered B2B prospect.
 * Automatically tokenizes contact info (name, phone, email) and deduplicates by source, name, and address.
 */
export async function saveProspect(params: ProspectPayload): Promise<boolean> {
  const supabase = createServerClient();
  const trimmedName = params.businessName.trim();
  const trimmedAddress = params.address.trim();

  try {
    // 1. Deduplicate by source, business name, and address
    const { data: existing, error: selectError } = await supabase
      .from('sdr_prospects')
      .select('id')
      .eq('source', params.source)
      .eq('business_name', trimmedName)
      .eq('address', trimmedAddress)
      .maybeSingle();

    if (selectError) {
      console.error('Error checking duplicate prospect:', selectError);
    }

    if (existing) {
      return false; // Skip duplicate
    }

    // 2. Tokenize contact details to comply with Rule 1
    const nameToken = params.contactName ? await tokenizePII(params.contactName, 'name') : null;
    const phoneToken = params.contactPhone ? await tokenizePII(params.contactPhone, 'phone') : null;
    const emailToken = params.contactEmail ? await tokenizePII(params.contactEmail, 'email') : null;

    // 3. Insert into sdr_prospects
    const { error: insertError } = await supabase
      .from('sdr_prospects')
      .insert({
        source: params.source,
        business_name: trimmedName,
        address: trimmedAddress,
        contact_name_token: nameToken,
        contact_phone_token: phoneToken,
        contact_email_token: emailToken,
        contact_title: params.contactTitle || 'Facilities Manager',
        signal_text: params.signalText,
        status: 'new',
      });

    if (insertError) {
      console.error('Error inserting prospect:', insertError);
      return false;
    }

    return true;
  } catch (err) {
    console.error('Exception saving prospect:', err);
    return false;
  }
}

// Helper to sleep for rate limiting
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
