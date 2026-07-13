// Supabase Edge Function: enqueue-followup
// Triggered by DB webhook on UPDATE of leads where status = 'approved'

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

// Function to calculate EST send window
function getNextValidSendTime(baseTime: Date, offsetHours: number): Date {
  const target = new Date(baseTime.getTime() + offsetHours * 60 * 60 * 1000);
  
  while (true) {
    // Check Eastern Time timezone components
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      weekday: 'short',
      hour: 'numeric',
    });

    const parts = formatter.formatToParts(target);
    const partMap = Object.fromEntries(parts.map(p => [p.type, p.value]));

    const day = partMap.weekday; // 'Mon', 'Tue', etc.
    const hour = parseInt(partMap.hour, 10);

    const isWeekend = day === 'Sat' || day === 'Sun';
    const isWorkingHours = hour >= 9 && hour < 18; // 9 AM - 6 PM

    if (!isWeekend && isWorkingHours) {
      break;
    }

    target.setTime(target.getTime() + 60 * 60 * 1000); // add 1 hour
  }

  return target;
}

serve(async (req) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const payload = await req.json();
    const lead = payload.record; // webhook sends { record: { id, status, received_at, ... } }

    if (!lead || lead.status !== 'approved') {
      return new Response(JSON.stringify({ message: 'Ignore: status is not approved' }), {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    const leadId = lead.id;
    const baseTime = lead.received_at ? new Date(lead.received_at) : new Date();

    // 1. Delete any existing follow-up queue entries for safety
    await supabase
      .from('follow_up_queue')
      .delete()
      .eq('lead_id', leadId);

    // 2. Schedule the 5 stages
    const stages = [
      { stage: '24h', channel: 'sms', offset: 24 },
      { stage: '48h', channel: 'email', offset: 48 },
      { stage: '72h', channel: 'sms', offset: 72 },
      { stage: '5day', channel: 'sms', offset: 120 }, // 5 days
      { stage: 'email', channel: 'email', offset: 240 }, // 10 days
    ];

    const insertions = stages.map((s) => {
      const scheduledAt = getNextValidSendTime(baseTime, s.offset);
      return {
        lead_id: leadId,
        stage: s.stage,
        channel: s.channel,
        scheduled_at: scheduledAt.toISOString(),
        status: 'pending',
      };
    });

    const { error: insertError } = await supabase
      .from('follow_up_queue')
      .insert(insertions);

    if (insertError) throw insertError;

    // Log action to audit log
    await supabase.from('agent_actions').insert({
      agent_id: 'enqueue-followup-edge',
      action_type: 'followups_enqueued',
      record_id: leadId,
      record_table: 'leads',
      actor: 'agent',
      outcome: `Enqueued 5 follow-up stages for lead ${leadId}`,
    });

    return new Response(JSON.stringify({ success: true, message: 'Followups scheduled successfully' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err: any) {
    console.error('Edge Function error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
