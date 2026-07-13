export interface ParsedLead {
  source: 'meta_dm' | 'web_form' | 'ringcentral' | 'sms' | 'voice_agent';
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  message: string;
  rawPayload: Record<string, unknown>;
}

export function parseMeta(payload: Record<string, unknown>): ParsedLead {
  // FastBots webhook structure: { message: string, customer_name: string, customer_phone?: string }
  const message = (payload.message as string) || '';
  const name = (payload.customer_name as string) || 'Meta User';
  const phone = (payload.customer_phone as string) || undefined;
  
  return {
    source: 'meta_dm',
    name,
    phone,
    message,
    rawPayload: payload,
  };
}

export function parseWebForm(payload: Record<string, unknown>): ParsedLead {
  // Web form layout: { name: string, email: string, phone: string, message: string, address?: string }
  const name = (payload.name as string) || '';
  const email = (payload.email as string) || '';
  const phone = (payload.phone as string) || '';
  const message = (payload.message as string) || '';
  const address = (payload.address as string) || undefined;

  return {
    source: 'web_form',
    name,
    email,
    phone,
    address,
    message: message || `Web Form Inquiry. Message: ${message}`,
    rawPayload: payload,
  };
}

export function parseRingCentral(payload: Record<string, unknown>): ParsedLead {
  // RingCentral call log: { from: { phoneNumber: string, name?: string }, direction: string, duration?: number }
  const fromObj = (payload.from as Record<string, unknown>) || {};
  const phone = (fromObj.phoneNumber as string) || '';
  const name = (fromObj.name as string) || 'RingCentral Caller';
  const message = `Inbound RingCentral call from ${name || 'unknown'}. Duration: ${payload.duration || 0}s.`;

  return {
    source: 'ringcentral',
    name,
    phone,
    message,
    rawPayload: payload,
  };
}

export function parseSMS(payload: Record<string, unknown>): ParsedLead {
  // Twilio SMS payload: { From: string, Body: string, FromCity?: string, FromState?: string }
  const phone = (payload.From as string) || '';
  const message = (payload.Body as string) || '';
  const name = `SMS Contact (${payload.FromCity || ''} ${payload.FromState || ''})`.trim() || 'SMS Contact';

  return {
    source: 'sms',
    name,
    phone,
    message,
    rawPayload: payload,
  };
}
