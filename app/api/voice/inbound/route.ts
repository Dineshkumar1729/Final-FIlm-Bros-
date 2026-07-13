import { NextRequest } from 'next/server';
import twilio from 'twilio';
import { createServerClient } from '@/lib/supabase';
import { tokenizePII } from '@/lib/tokenizer';
import { logAction } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const agentId = 'voice-agent-intake';
  const supabase = createServerClient();

  try {
    const rawBody = await req.text();
    const params = new URLSearchParams(rawBody);
    const callSid = params.get('CallSid') || '';
    const fromNumber = params.get('From') || '';
    const toNumber = params.get('To') || '';

    if (!callSid) {
      return new Response('Missing CallSid', { status: 400 });
    }

    // Tokenize caller phone number (Rule 1)
    const phoneToken = fromNumber ? await tokenizePII(fromNumber, 'phone') : null;

    // Create call record in voice_calls table
    await supabase
      .from('voice_calls')
      .insert({
        call_sid: callSid,
        from_number_token: phoneToken,
        to_number: toNumber,
        state: 'GREETING',
        status: 'in_progress',
        slots_filled: {},
      });

    logAction({
      agentId,
      actionType: 'voice_call_started',
      recordId: null, // we can map it or search by callSid
      recordTable: 'voice_calls',
      actor: 'agent',
      outcome: `Inbound call stream requested. Sid: ${callSid}`,
    });

    const response = new twilio.twiml.VoiceResponse();
    
    // TwiML Stream instructions: opens WebSocket connection to Supabase Edge Function
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseRef = supabaseUrl.replace('https://', '').split('.')[0];
    const wsUrl = `wss://${supabaseRef}.supabase.co/functions/v1/voice-stream?callSid=${callSid}`;

    response.say({ voice: 'Polly.Joanna' }, 'Connecting to Film Bros command center...');

    const connect = response.connect();
    connect.stream({ url: wsUrl });

    return new Response(response.toString(), {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (error: any) {
    console.error('Inbound voice route error:', error);
    const response = new twilio.twiml.VoiceResponse();
    response.say('We are currently experiencing technical difficulties. Please try again later.');
    return new Response(response.toString(), {
      headers: { 'Content-Type': 'text/xml' },
      status: 500,
    });
  }
}
