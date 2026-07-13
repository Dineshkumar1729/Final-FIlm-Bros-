import twilio from 'twilio';
import { logAction } from './audit';

const TEST_MODE = process.env.TEST_MODE === 'true';

const twilioSid = process.env.TWILIO_ACCOUNT_SID;
const twilioToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFrom = process.env.TWILIO_PHONE_NUMBER || '+16472609544';

// Safely construct Twilio client
const twilioClient = twilioSid && twilioToken ? twilio(twilioSid, twilioToken) : null;

export interface SendSMSResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

/**
 * Sends an SMS using Twilio.
 */
export async function sendSMS(to: string, body: string, agentId = 'system'): Promise<SendSMSResult> {
  try {
    if (TEST_MODE) {
      console.log(`[TEST MODE SMS] To: ${to} | Body: ${body}`);
      logAction({
        agentId,
        actionType: 'sms_sent_test',
        actor: 'agent',
        outcome: `SMS Simulation successful to ${to}`,
      });
      return { success: true, messageId: 'simulated_sms_id' };
    }

    if (!twilioClient) {
      throw new Error('Twilio credentials are not configured in environment variables');
    }

    const response = await twilioClient.messages.create({
      to,
      from: twilioFrom,
      body,
    });

    logAction({
      agentId,
      actionType: 'sms_sent',
      actor: 'agent',
      outcome: `SMS sent successfully, Sid: ${response.sid}`,
    });

    return { success: true, messageId: response.sid };
  } catch (error: any) {
    console.error('Twilio SMS error:', error);
    logAction({
      agentId,
      actionType: 'sms_sent_failed',
      actor: 'agent',
      outcome: `SMS failed to send to ${to}`,
      errorMessage: error.message || String(error),
    });
    return { success: false, error: error.message || String(error) };
  }
}

/**
 * Sends an Email using Resend API.
 */
export async function sendEmail(to: string, subject: string, body: string, agentId = 'system'): Promise<SendEmailResult> {
  const resendKey = process.env.RESEND_API_KEY;

  try {
    if (TEST_MODE) {
      console.log(`[TEST MODE EMAIL] To: ${to} | Subject: ${subject} | Body: ${body}`);
      logAction({
        agentId,
        actionType: 'email_sent_test',
        actor: 'agent',
        outcome: `Email Simulation successful to ${to}`,
      });
      return { success: true, id: 'simulated_email_id' };
    }

    if (!resendKey) {
      throw new Error('RESEND_API_KEY is not configured in environment variables');
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: 'Film Bros Command <no-reply@filmbros.ca>',
        to,
        subject,
        html: `<p style="white-space: pre-line;">${body}</p>`,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Resend API failed: ${res.status} ${errorText}`);
    }

    const data = await res.json();
    
    logAction({
      agentId,
      actionType: 'email_sent',
      actor: 'agent',
      outcome: `Email sent successfully, Resend ID: ${data.id}`,
    });

    return { success: true, id: data.id };
  } catch (error: any) {
    console.error('Resend Email error:', error);
    logAction({
      agentId,
      actionType: 'email_sent_failed',
      actor: 'agent',
      outcome: `Email failed to send to ${to}`,
      errorMessage: error.message || String(error),
    });
    return { success: false, error: error.message || String(error) };
  }
}
