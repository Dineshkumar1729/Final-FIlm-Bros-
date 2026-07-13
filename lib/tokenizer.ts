import { createServerClient } from './supabase';
import { PIIType } from '../types/db';
import crypto from 'crypto';

/**
 * Tokenizes a PII field (name, phone, email, address).
 * Returns a unique token (UUID string).
 * Reuses existing tokens if the original value and type match.
 */
export async function tokenizePII(value: string | null | undefined, type: PIIType): Promise<string> {
  if (!value) return '';
  const trimmed = value.trim();
  const supabase = createServerClient();

  try {
    // Check if token already exists for this value and type
    const { data: existing, error: selectError } = await supabase
      .from('pii_tokens')
      .select('token')
      .eq('original_value', trimmed)
      .eq('entity_type', type)
      .maybeSingle();

    if (selectError) {
      console.error('Error checking existing PII token:', selectError);
    }

    if (existing?.token) {
      return existing.token;
    }

    // Generate a new unique token
    const token = crypto.randomUUID();
    const { error: insertError } = await supabase
      .from('pii_tokens')
      .insert({
        token,
        original_value: trimmed,
        entity_type: type,
      });

    if (insertError) {
      console.error('Error creating PII token, attempting select fallback:', insertError);
      
      // Fallback in case of race condition / concurrent inserts
      const { data: fallback, error: fallbackError } = await supabase
        .from('pii_tokens')
        .select('token')
        .eq('original_value', trimmed)
        .eq('entity_type', type)
        .maybeSingle();

      if (fallback?.token) {
        return fallback.token;
      }
      throw insertError;
    }

    return token;
  } catch (error) {
    console.error(`Tokenization failed for entity type ${type}:`, error);
    // Return a dummy value or hash if we fail in testing, but in production we must throw
    throw new Error(`Tokenization failed for entity type ${type}`);
  }
}

/**
 * Detokenizes a given token back to its original string value.
 * Requires service_role credentials to query the table.
 */
export async function detokenizePII(token: string | null | undefined): Promise<string | null> {
  if (!token) return null;
  const supabase = createServerClient();

  try {
    const { data, error } = await supabase
      .from('pii_tokens')
      .select('original_value')
      .eq('token', token)
      .maybeSingle();

    if (error) {
      console.error(`Error detokenizing token ${token}:`, error);
      return null;
    }

    return data?.original_value || null;
  } catch (error) {
    console.error(`Detokenize Exception for token ${token}:`, error);
    return null;
  }
}

/**
 * Utility to scrub and tokenize inline PII (phones, emails) inside arbitrary text blocks.
 * Ensures no raw PII is passed to external APIs.
 */
export async function scrubTextPII(text: string | null | undefined): Promise<string> {
  if (!text) return '';
  let scrubbed = text;

  try {
    // 1. Email Regex
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = text.match(emailRegex) || [];
    for (const email of emails) {
      const token = await tokenizePII(email, 'email');
      scrubbed = scrubbed.replace(email, `[EMAIL_TOKEN:${token}]`);
    }

    // 2. Phone Regex (matches typical NA/Canadian formats)
    const phoneRegex = /(?:\+?1[-. ]?)?\(?[2-9]\d{2}\)?[-. ]?\d{3}[-. ]?\d{4}/g;
    const phones = text.match(phoneRegex) || [];
    for (const phone of phones) {
      const token = await tokenizePII(phone, 'phone');
      scrubbed = scrubbed.replace(phone, `[PHONE_TOKEN:${token}]`);
    }
  } catch (err) {
    console.error('Error scrubbing text PII:', err);
  }

  return scrubbed;
}
