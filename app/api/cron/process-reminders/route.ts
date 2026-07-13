import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { triggerNotification } from "@/services/notifications/coordinator";
import { detokenizePII } from "@/lib/tokenizer";

export const dynamic = "force-dynamic";

/**
 * POST: Runs the reminder cron job scanning upcoming scheduled appointments
 * and dispatching 24-hour and 1-hour SMS/email reminders.
 */
export async function POST(req: NextRequest) {
  // 1. Verify cron authorization secret
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runRemindersScanner();
}

/**
 * GET: Supported in test mode only to run the reminder cron manually
 */
export async function GET(req: NextRequest) {
  if (process.env.TEST_MODE !== "true") {
    return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
  }

  return runRemindersScanner();
}

async function runRemindersScanner() {
  const supabase = await createClient();
  const now = new Date();
  
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const in1Hour = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

  let sent24hCount = 0;
  let sent1hCount = 0;
  const errors: string[] = [];

  try {
    // -----------------------------------------------------------------
    // SCAN 1: 24-Hour Reminders
    // -----------------------------------------------------------------
    const { data: appts24h, error: err24h } = await supabase
      .from("appointments")
      .select("*, leads(*)")
      .eq("status", "scheduled")
      .eq("reminder_sent_24h", false)
      .lte("start_time", in24Hours)
      .gte("start_time", now.toISOString());

    if (err24h) throw err24h;

    for (const appt of (appts24h || [])) {
      try {
        const lead = appt.leads;
        if (!lead) {
          throw new Error(`Appointment ${appt.id} is missing a linked lead record.`);
        }

        // Detokenize client name
        const rawName = lead.name_token ? await detokenizePII(lead.name_token) : "Valued Client";
        const formattedTime = new Date(appt.start_time).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });

        const variables = {
          client_name: rawName || "Valued Client",
          service_type: appt.service_type,
          appointment_time: formattedTime,
          location: appt.location || "our Film Bros Facility",
        };

        // Send 24-hour SMS reminder
        if (lead.phone_token) {
          await triggerNotification({
            leadId: lead.id,
            channel: "sms",
            templateKey: "appointment_remind_24h_sms",
            variables,
          });
        }

        // Send 24-hour email reminder
        if (lead.email_token) {
          await triggerNotification({
            leadId: lead.id,
            channel: "email",
            templateKey: "appointment_remind_24h_email_body",
            variables,
          });
        }

        // Mark 24h reminder as sent
        const { error: updateErr } = await supabase
          .from("appointments")
          .update({ reminder_sent_24h: true })
          .eq("id", appt.id);

        if (updateErr) throw updateErr;
        sent24hCount++;
      } catch (apptErr: any) {
        console.error(`Error processing 24h reminder for appt ${appt.id}:`, apptErr);
        errors.push(`24h Appointment ${appt.id}: ${apptErr.message || String(apptErr)}`);
      }
    }

    // -----------------------------------------------------------------
    // SCAN 2: 1-Hour Reminders
    // -----------------------------------------------------------------
    const { data: appts1h, error: err1h } = await supabase
      .from("appointments")
      .select("*, leads(*)")
      .eq("status", "scheduled")
      .eq("reminder_sent_1h", false)
      .lte("start_time", in1Hour)
      .gte("start_time", now.toISOString());

    if (err1h) throw err1h;

    for (const appt of (appts1h || [])) {
      try {
        const lead = appt.leads;
        if (!lead) {
          throw new Error(`Appointment ${appt.id} is missing a linked lead record.`);
        }

        // Detokenize client name
        const rawName = lead.name_token ? await detokenizePII(lead.name_token) : "Valued Client";
        const formattedTime = new Date(appt.start_time).toLocaleString("en-US", {
          timeStyle: "short",
        });

        const variables = {
          client_name: rawName || "Valued Client",
          service_type: appt.service_type,
          appointment_time: formattedTime,
        };

        // Send 1-hour SMS reminder
        if (lead.phone_token) {
          await triggerNotification({
            leadId: lead.id,
            channel: "sms",
            templateKey: "appointment_remind_1h_sms",
            variables,
          });
        }

        // Mark 1h reminder as sent
        const { error: updateErr } = await supabase
          .from("appointments")
          .update({ reminder_sent_1h: true })
          .eq("id", appt.id);

        if (updateErr) throw updateErr;
        sent1hCount++;
      } catch (apptErr: any) {
        console.error(`Error processing 1h reminder for appt ${appt.id}:`, apptErr);
        errors.push(`1h Appointment ${appt.id}: ${apptErr.message || String(apptErr)}`);
      }
    }

    return NextResponse.json({
      success: true,
      sent24hCount,
      sent1hCount,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error("[CRON REMINDERS ERROR]", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message || String(error) },
      { status: 500 }
    );
  }
}
