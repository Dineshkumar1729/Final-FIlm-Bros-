import { NextRequest, NextResponse } from 'next/server';
import twilio from 'twilio';
import { createServerClient } from '@/lib/supabase';
import { tokenizePII } from '@/lib/tokenizer';
import { classifyInboundMessage } from '@/lib/escalation';
import { cancelRemainingStages } from '@/lib/followup-utils';
import { sendSMS } from '@/lib/sender';
import { logAction } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const TEST_MODE = process.env.TEST_MODE === 'true';

export async function POST(req: NextRequest) {
  const agentId = 'sms-reply-handler';
  
  try {
    const rawBody = await req.text();
    const params = new URLSearchParams(rawBody);
    const fromNumber = params.get('From') || '';
    const bodyText = params.get('Body') || '';
    
    if (!fromNumber || !bodyText) {
      return NextResponse.json({ error: 'Missing From or Body parameter' }, { status: 400 });
    }

    // Webhook validation
    if (!TEST_MODE) {
      const twilioSignature = req.headers.get('x-twilio-signature') || '';
      const url = process.env.AUTH_URL ? `${process.env.AUTH_URL}/api/replies/sms` : '';
      const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || '';
      
      const payloadObj: Record<string, string> = {};
      for (const [key, value] of params.entries()) {
        payloadObj[key] = value;
      }

      const isValid = twilio.validateRequest(twilioAuthToken, twilioSignature, url, payloadObj);
      if (!isValid) {
        logAction({
          agentId,
          actionType: 'webhook_auth_failed',
          actor: 'agent',
          outcome: 'Invalid Twilio Signature on SMS reply',
        });
        return NextResponse.json({ error: 'Unauthorized: Invalid Twilio Signature' }, { status: 401 });
      }
    }

    // Tokenize phone number to query the leads database securely (Rule 1)
    const phoneToken = await tokenizePII(fromNumber, 'phone');

    const supabase = createServerClient();

    // Query most recent active lead associated with this phone token
    const { data: lead, error: leadError } = await supabase
      .from('leads')
      .select('*')
      .eq('phone_token', phoneToken)
      .order('received_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (leadError) {
      throw leadError;
    }

    if (!lead) {
      // Lead not found in database, log and exit
      logAction({
        agentId,
        actionType: 'unmapped_sms_received',
        actor: 'agent',
        outcome: `SMS reply from unmapped number token: ${phoneToken.substring(0, 8)}`,
      });
      
      const twiml = new twilio.twiml.MessagingResponse();
      return new Response(twiml.toString(), {
        headers: { 'Content-Type': 'text/xml' },
      });
    }

    // Mark lead as replied (halts automation sequence)
    await supabase
      .from('leads')
      .update({ replied_at: new Date().toISOString() })
      .eq('id', lead.id);

    // Cancel all pending follow-up queue stages
    await cancelRemainingStages(lead.id, 'Client replied to SMS');

    // Run message classifier
    const classification = await classifyInboundMessage(bodyText);

    logAction({
      agentId,
      actionType: 'sms_reply_classified',
      recordId: lead.id,
      recordTable: 'leads',
      actor: 'agent',
      outcome: `Classified reply as ${classification.category}. Rationale: ${classification.rationale}`,
    });

    if (classification.category === 'UNSUBSCRIBE') {
      // Add to opt-out registry
      await supabase
        .from('opt_out_registry')
        .insert({
          identifier_type: 'phone',
          identifier_value: phoneToken,
          reason: 'Client requested SMS unsubscribe',
        });

      // Update lead status to opted_out
      await supabase
        .from('leads')
        .update({ status: 'opted_out' })
        .eq('id', lead.id);

      logAction({
        agentId,
        actionType: 'lead_opted_out',
        recordId: lead.id,
        recordTable: 'leads',
        actor: 'agent',
        outcome: 'Lead unsubscribed, registered in opt_out_registry',
      });

    } else if (classification.category === 'ESCALATE') {
      // Escalation request: notify Josh immediately via SMS (Rule 7 escalation)
      const joshMobile = process.env.JOSH_MOBILE_NUMBER;
      if (joshMobile) {
        const preview = bodyText.length > 60 ? `${bodyText.substring(0, 57)}...` : bodyText;
        const alertMessage = `🔔 Film Bros Escalation: Lead from ${lead.source} replied: "${preview}"`;
        await sendSMS(joshMobile, alertMessage, agentId);
      } else {
        console.warn('JOSH_MOBILE_NUMBER is not set. Skipping escalation SMS.');
      }

      // Add to alerts table
      await supabase
        .from('alerts')
        .insert({
          type: 'lead_escalation',
          severity: 'warning',
          message: `Inbound message from lead requires escalation: "${bodyText}"`,
          agent_id: agentId,
        });

      logAction({
        agentId,
        actionType: 'lead_escalated',
        recordId: lead.id,
        recordTable: 'leads',
        actor: 'agent',
        outcome: 'Escalation triggered for Josh mobile',
      });
    }

    // Return empty TwiML response to satisfy Twilio webhook
    const twiml = new twilio.twiml.MessagingResponse();
    return new Response(twiml.toString(), {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (error: any) {
    console.error('Inbound SMS reply route error:', error);
    logAction({
      agentId,
      actionType: 'sms_reply_error',
      actor: 'agent',
      outcome: 'Failed to process Twilio SMS reply webhook',
      errorMessage: error.message || String(error),
    });
    
    // Fallback empty TwiML
    const twiml = new twilio.twiml.MessagingResponse();
    return new Response(twiml.toString(), {
      headers: { 'Content-Type': 'text/xml' },
    });
  }
}
