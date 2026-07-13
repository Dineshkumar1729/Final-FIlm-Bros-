import { BaseAgent } from '../lib/agent-base';
import { createServerClient } from '../lib/supabase';
import { hasLeadReplied, cancelRemainingStages } from '../lib/followup-utils';
import { draftFollowUpMessage } from '../lib/message-drafter';
import { sendSMS, sendEmail } from '../lib/sender';
import { detokenizePII } from '../lib/tokenizer';
import { FollowUpQueueItem, Lead } from '../types/db';
import { queueForApproval } from '../services/approvals/coordinator';

export class FollowUpAgent extends BaseAgent {
  id = 'followup-agent';

  async run(): Promise<void> {
    const supabase = createServerClient();
    const nowStr = new Date().toISOString();

    // -------------------------------------------------------------
    // PHASE 1: Draft pending scheduled follow-ups
    // -------------------------------------------------------------
    const { data: pendingItems, error: pendingError } = await supabase
      .from('follow_up_queue')
      .select('*, leads(*)')
      .eq('status', 'pending')
      .lte('scheduled_at', nowStr);

    if (pendingError) {
      throw new Error(`Failed to fetch pending followups: ${pendingError.message}`);
    }

    for (const item of (pendingItems || [])) {
      try {
        const lead = item.leads as Lead;
        
        // 1. Check if lead already replied
        const replied = await hasLeadReplied(lead.id);
        if (replied) {
          await cancelRemainingStages(lead.id, 'Lead replied before draft generated');
          continue;
        }

        // 2. Draft message
        const draftText = await draftFollowUpMessage({
          leadId: lead.id,
          stage: item.stage,
          channel: item.channel,
        });

        // 3. Put into queue for HITL approval
        const { error: updateError } = await supabase
          .from('follow_up_queue')
          .update({
            draft_content: draftText,
            status: 'awaiting_approval',
          })
          .eq('id', item.id);

        if (updateError) throw updateError;

        // 4. Queue in unified approval queue
        await queueForApproval({
          tenantId: item.tenant_id,
          type: item.channel === 'sms' ? 'sms_draft' : 'email_draft',
          leadId: lead.id,
          title: `Follow-up stage ${item.stage} via ${item.channel.toUpperCase()}`,
          aiContent: draftText,
          metadata: { follow_up_queue_id: item.id },
        });

        await this.logAction(
          'followup_drafted',
          item.id,
          'follow_up_queue',
          null,
          `Generated draft for lead ${lead.id} stage ${item.stage} (${item.channel})`
        );
      } catch (err: any) {
        console.error(`Error drafting followup ID ${item.id}:`, err);
        await supabase
          .from('follow_up_queue')
          .update({ status: 'failed', skip_reason: err.message || String(err) })
          .eq('id', item.id);
      }
    }

    // -------------------------------------------------------------
    // PHASE 2: Send approved follow-ups
    // -------------------------------------------------------------
    const { data: approvedItems, error: approvedError } = await supabase
      .from('follow_up_queue')
      .select('*, leads(*)')
      .eq('status', 'approved')
      .lte('scheduled_at', nowStr);

    if (approvedError) {
      throw new Error(`Failed to fetch approved followups: ${approvedError.message}`);
    }

    for (const item of (approvedItems || [])) {
      try {
        const lead = item.leads as Lead;

        // Double check: check if client replied in the meantime
        const replied = await hasLeadReplied(lead.id);
        if (replied) {
          await cancelRemainingStages(lead.id, 'Lead replied before message sent');
          continue;
        }

        const messageContent = item.approved_content || item.draft_content || '';
        if (!messageContent) {
          throw new Error('Follow-up message content is empty');
        }

        // Substitute placeholders (like {{Client Name}}) with actual detokenized values
        const rawName = lead.name_token ? await detokenizePII(lead.name_token) : 'Valued Client';
        const personalizedContent = messageContent.replace(/\{\{\s*Client Name\s*\}\}/gi, rawName || 'there');

        if (item.channel === 'sms') {
          const rawPhone = lead.phone_token ? await detokenizePII(lead.phone_token) : '';
          if (!rawPhone) {
            throw new Error('Phone token could not be detokenized or is missing');
          }

          // Trigger SMS send
          const smsResult = await sendSMS(rawPhone, personalizedContent, this.id);
          if (!smsResult.success) {
            throw new Error(`SMS send failure: ${smsResult.error}`);
          }

        } else if (item.channel === 'email') {
          const rawEmail = lead.email_token ? await detokenizePII(lead.email_token) : '';
          if (!rawEmail) {
            throw new Error('Email token could not be detokenized or is missing');
          }

          // Trigger Email send
          const emailSubject = `Film Bros Follow-Up - ${item.stage}`;
          const emailResult = await sendEmail(rawEmail, emailSubject, personalizedContent, this.id);
          if (!emailResult.success) {
            throw new Error(`Email send failure: ${emailResult.error}`);
          }
        }

        // Update queue item to sent
        const { error: updateError } = await supabase
          .from('follow_up_queue')
          .update({
            status: 'sent',
            sent_at: new Date().toISOString(),
          })
          .eq('id', item.id);

        if (updateError) throw updateError;

        await this.logAction(
          'followup_sent',
          item.id,
          'follow_up_queue',
          null,
          `Sent stage ${item.stage} follow-up via ${item.channel} to lead ${lead.id}`
        );
      } catch (err: any) {
        console.error(`Error sending approved followup ID ${item.id}:`, err);
        await supabase
          .from('follow_up_queue')
          .update({ status: 'failed', skip_reason: err.message || String(err) })
          .eq('id', item.id);
      }
    }
  }
}
