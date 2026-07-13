// Supabase Edge Function: voice-stream
// Real-time voice agent WebSocket server for Twilio Media Streams

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEEPGRAM_KEY = Deno.env.get('DEEPGRAM_API_KEY') || '';
const ELEVENLABS_KEY = Deno.env.get('ELEVENLABS_API_KEY') || '';
const CLAUDE_KEY = Deno.env.get('ANTHROPIC_API_KEY') || '';
const VOICE_ID = Deno.env.get('ELEVENLABS_JOSH_VOICE_ID') || 'set-after-day-16-voice-clone';

// Conversation States: GREETING -> SLOT_FILLING -> BOOKING -> CONFIRMING -> FAREWELL
interface ConversationState {
  state: 'GREETING' | 'SLOT_FILLING' | 'BOOKING' | 'CONFIRMING' | 'FAREWELL';
  slots: {
    name?: string;
    address?: string;
    project_type?: string;
    film_interest?: string;
    urgency?: string;
  };
  callSid: string;
  transcript: string[];
}

serve(async (req) => {
  if (req.headers.get('upgrade') !== 'websocket') {
    return new Response('Expected WebSocket upgrade', { status: 400 });
  }

  const { socket: twilioSocket, response } = Deno.upgradeWebSocket(req);
  const urlParams = new URL(req.url).searchParams;
  const callSid = urlParams.get('callSid') || 'unknown_sid';

  const state: ConversationState = {
    state: 'GREETING',
    slots: {},
    callSid,
    transcript: [],
  };

  let streamSid = '';
  let deepgramSocket: WebSocket | null = null;

  twilioSocket.onopen = () => {
    console.log(`[Twilio WS] Connection opened for call ${callSid}`);
    
    // Connect to Deepgram Nova-2 en-CA with 400ms endpointing for real-time transcription
    const dgUrl = 'wss://api.deepgram.com/v1/listen?model=nova-2&language=en-CA&endpointing=400&encoding=mulaw&sample_rate=8000';
    deepgramSocket = new WebSocket(dgUrl, ['token', DEEPGRAM_KEY]);

    deepgramSocket.onopen = () => {
      console.log('[Deepgram WS] Connection established');
      // Send initial greeting to client
      sendSpeechResponse(twilioSocket, streamSid, "Hi! Thanks for calling Film Bros. This is Josh. How can I help you today?");
    };

    deepgramSocket.onmessage = async (event) => {
      const data = JSON.parse(event.data);
      const transcript = data.channel?.alternatives?.[0]?.transcript;
      const isFinal = data.is_final;

      if (transcript && isFinal) {
        console.log(`[User Said]: ${transcript}`);
        state.transcript.push(`User: ${transcript}`);
        
        // Process transcript through slot filling state machine
        const botReply = await processDialogTurn(state, transcript);
        state.transcript.push(`Josh: ${botReply}`);
        
        // Synthesize and stream speech back
        await sendSpeechResponse(twilioSocket, streamSid, botReply);
      }
    };

    deepgramSocket.onerror = (err) => console.error('[Deepgram Error]', err);
    deepgramSocket.onclose = () => console.log('[Deepgram WS] Closed');
  };

  twilioSocket.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    
    switch (msg.event) {
      case 'connected':
        console.log('[Twilio WS] Media Stream connected');
        break;
      case 'start':
        streamSid = msg.start.streamSid;
        console.log(`[Twilio WS] Stream started. Sid: ${streamSid}`);
        break;
      case 'media':
        // Forward raw mulaw 8000Hz audio chunks from Twilio to Deepgram
        if (deepgramSocket && deepgramSocket.readyState === WebSocket.OPEN) {
          const rawAudioBase64 = msg.media.payload;
          const binaryBuffer = Uint8Array.from(atob(rawAudioBase64), c => c.charCodeAt(0));
          deepgramSocket.send(binaryBuffer);
        }
        break;
      case 'stop':
        console.log('[Twilio WS] Media Stream stopped');
        twilioSocket.close();
        break;
    }
  };

  twilioSocket.onerror = (err) => console.error('[Twilio Socket Error]', err);
  twilioSocket.onclose = async () => {
    console.log('[Twilio WS] Connection closed');
    if (deepgramSocket) deepgramSocket.close();
    
    // Save call transcription and confirmation SMS trigger
    await saveCallSummary(state);
  };

  return response;
});

/**
 * Dialog State Machine processor utilizing Claude Sonnet to extract slots and formulate replies.
 */
async function processDialogTurn(state: ConversationState, utterance: string): Promise<string> {
  const systemPrompt = `You are Josh, the Sales Lead at Film Bros, answering a call in real time.
Maintain a warm, professional, Canadian automotive window tinting specialist voice.
You are running a slot-filling conversation to collect 5 details:
1. Caller Name (name)
2. Address/Location (address)
3. Project Type (project_type: automotive, residential, or commercial)
4. Film Interest (film_interest: premium ceramic, sun control, frosted privacy, security, etc.)
5. Urgency (urgency: immediate, next week, flexible)

Current state of slots filled: ${JSON.stringify(state.slots)}
Current Dialog State: ${state.state}
Entire conversation history so far:
${state.transcript.join('\n')}

Guidelines:
- Keep responses short, conversational, and direct (1-2 sentences maximum for voice dialogue).
- If slots are missing, ask for them naturally. Only ask for 1 slot at a time.
- If all 5 slots are filled, transition the user to BOOKING state and offer to book a discovery call.
- If the user says something aggressive, angry, or lists key escalation words (lawsuit, refund, scam), immediately state: "I'm going to transfer this call directly to my personal line so we can get this sorted out right away." and set state to FAREWELL.

Response JSON format:
{
  "updated_slots": { ... },
  "next_state": "GREETING" | "SLOT_FILLING" | "BOOKING" | "CONFIRMING" | "FAREWELL",
  "reply": "Speech text Josh will say"
}`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20240620',
        max_tokens: 500,
        system: systemPrompt,
        messages: [{ role: 'user', content: `Utterance: "${utterance}"` }],
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      throw new Error(`Claude API returned status ${res.status}`);
    }

    const data = await res.json();
    const responseText = data.content[0]?.text || '';
    const parsed = JSON.parse(responseText.trim());

    state.slots = { ...state.slots, ...parsed.updated_slots };
    state.state = parsed.next_state || 'SLOT_FILLING';

    return parsed.reply || 'Sorry, could you repeat that?';
  } catch (err) {
    console.error('Claude Dialog turn failed:', err);
    return "Got it. Let me get some details from you to book a consultation. What was your name?";
  }
}

/**
 * Calls ElevenLabs to synthesize speech in mulaw 8000Hz (perfect match for Twilio streams)
 * and writes base64 frames to the Twilio WebSocket.
 */
async function sendSpeechResponse(twilioSocket: WebSocket, streamSid: string, text: string) {
  if (twilioSocket.readyState !== WebSocket.OPEN || !streamSid) return;

  try {
    const elUrl = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/stream?output_format=mulaw_8000`;
    const response = await fetch(elUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_monolingual_v1',
        voice_settings: { stability: 0.75, similarity_boost: 0.85, style: 0.3 },
      }),
    });

    if (!response.ok) {
      console.error(`ElevenLabs failed: ${response.status}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) return;

    // Read audio chunk stream and send base64 encoded audio payloads to Twilio
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // Convert chunk to base64
      let binary = '';
      const len = value.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(value[i]);
      }
      const base64Audio = btoa(binary);

      twilioSocket.send(JSON.stringify({
        event: 'media',
        streamSid,
        media: { payload: base64Audio },
      }));
    }
  } catch (err) {
    console.error('ElevenLabs Speech streaming failed:', err);
  }
}

/**
 * Saves conversation transcript to the database and schedules follow-up confirmation SMS.
 */
async function saveCallSummary(state: ConversationState) {
  // Save summary to Supabase voice_calls table
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const fullTranscript = state.transcript.join('\n');
    
    // Update voice_call record
    const { error } = await supabase
      .from('voice_calls')
      .update({
        state: state.state,
        slots_filled: state.slots,
        transcript: fullTranscript,
        status: 'completed',
        ended_at: new Date().toISOString(),
      })
      .eq('call_sid', state.callSid);

    if (error) {
      console.error('Failed to save call summary:', error);
    }
  } catch (err) {
    console.error('Error in saveCallSummary:', err);
  }
}
