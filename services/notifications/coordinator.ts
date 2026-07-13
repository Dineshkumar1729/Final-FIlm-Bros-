import { createServerClient } from "@/lib/supabase";
import { compileTemplate, NOTIFICATION_TEMPLATES, TemplateKey } from "./templates";
import { sendSMS, sendEmail } from "@/lib/sender";
import { detokenizePII } from "@/lib/tokenizer";

export interface TriggerNotificationParams {
  userId?: string; // Set if notifying a staff member
  leadId?: string; // Set if notifying a customer or linking to a lead
  channel: "sms" | "email" | "in_app";
  templateKey: TemplateKey;
  variables: Record<string, string | number>;
  subject?: string; // Optional override
}

/**
 * Sends a notification compiled from templates, writes to notifications log,
 * and executes SMS/email sending.
 */
export async function triggerNotification(params: TriggerNotificationParams) {
  const supabase = createServerClient();
  const { userId, leadId, channel, templateKey, variables, subject: subjectOverride } = params;

  // 1. Compile template body
  const templateContent = NOTIFICATION_TEMPLATES[templateKey];
  if (!templateContent) {
    throw new Error(`Template not found for key: ${templateKey}`);
  }
  const body = compileTemplate(templateContent, variables);

  // Compile subject for email
  let subject = subjectOverride || "";
  if (channel === "email" && !subject) {
    const subjectKey = `${templateKey}_subject` as TemplateKey;
    const subjectTemplate = NOTIFICATION_TEMPLATES[subjectKey];
    if (subjectTemplate) {
      subject = compileTemplate(subjectTemplate, variables);
    } else {
      subject = "Notification from Film Bros";
    }
  }

  // 2. Prepare DB record with explicit type definitions
  const notificationRecord: {
    tenant_id: string;
    user_id: string | null;
    lead_id: string | null;
    channel: "sms" | "email" | "in_app";
    subject: string | null;
    body: string;
    status: "pending" | "sent" | "failed" | "read";
    sent_at: string | null;
  } = {
    tenant_id: "00000000-0000-0000-0000-000000000000",
    user_id: userId || null,
    lead_id: leadId || null,
    channel,
    subject: subject || null,
    body,
    status: "pending",
    sent_at: null,
  };

  // 3. Dispatch based on channel
  try {
    if (channel === "in_app") {
      if (!userId) {
        throw new Error("user_id is required for in_app notifications");
      }
      
      // In-app notifications are instantly ready to view (pending = unread)
      notificationRecord.status = "pending";
      
      const { data, error } = await supabase
        .from("notifications")
        .insert(notificationRecord)
        .select()
        .single();
        
      if (error) throw error;
      return { success: true, notificationId: data.id };
    }

    if (channel === "sms") {
      let destinationPhone = "";

      if (userId) {
        // Fetch staff phone
        const { data: user, error: userErr } = await supabase
          .from("users")
          .select("phone")
          .eq("id", userId)
          .single();
        if (userErr || !user?.phone) {
          throw new Error(`User phone number not found or error: ${userErr?.message}`);
        }
        destinationPhone = user.phone;
      } else if (leadId) {
        // Fetch client phone and detokenize
        const { data: lead, error: leadErr } = await supabase
          .from("leads")
          .select("phone_token")
          .eq("id", leadId)
          .single();
        if (leadErr || !lead?.phone_token) {
          throw new Error(`Lead phone token not found or error: ${leadErr?.message}`);
        }
        const rawPhone = await detokenizePII(lead.phone_token);
        if (!rawPhone) {
          throw new Error("Could not detokenize lead phone number");
        }
        destinationPhone = rawPhone;
      }

      if (!destinationPhone) {
        throw new Error("Destination phone number is empty");
      }

      const smsResult = await sendSMS(destinationPhone, body, "notification-coordinator");
      notificationRecord.status = smsResult.success ? "sent" : "failed";
      notificationRecord.sent_at = smsResult.success ? new Date().toISOString() : null;

      const { data, error } = await supabase
        .from("notifications")
        .insert(notificationRecord)
        .select()
        .single();
        
      if (error) throw error;
      if (!smsResult.success) {
        throw new Error(smsResult.error);
      }
      return { success: true, notificationId: data.id };
    }

    if (channel === "email") {
      let destinationEmail = "";

      if (userId) {
        // Fetch staff email
        const { data: user, error: userErr } = await supabase
          .from("users")
          .select("email")
          .eq("id", userId)
          .single();
        if (userErr || !user?.email) {
          throw new Error(`User email not found or error: ${userErr?.message}`);
        }
        destinationEmail = user.email;
      } else if (leadId) {
        // Fetch client email and detokenize
        const { data: lead, error: leadErr } = await supabase
          .from("leads")
          .select("email_token")
          .eq("id", leadId)
          .single();
        if (leadErr || !lead?.email_token) {
          throw new Error(`Lead email token not found or error: ${leadErr?.message}`);
        }
        const rawEmail = await detokenizePII(lead.email_token);
        if (!rawEmail) {
          throw new Error("Could not detokenize lead email");
        }
        destinationEmail = rawEmail;
      }

      if (!destinationEmail) {
        throw new Error("Destination email is empty");
      }

      const emailResult = await sendEmail(destinationEmail, subject, body, "notification-coordinator");
      notificationRecord.status = emailResult.success ? "sent" : "failed";
      notificationRecord.sent_at = emailResult.success ? new Date().toISOString() : null;

      const { data, error } = await supabase
        .from("notifications")
        .insert(notificationRecord)
        .select()
        .single();
        
      if (error) throw error;
      if (!emailResult.success) {
        throw new Error(emailResult.error);
      }
      return { success: true, notificationId: data.id };
    }
    
    throw new Error(`Unsupported channel type: ${channel}`);
  } catch (err: any) {
    console.error(`[NOTIFICATION FAILURE] channel=${channel} template=${templateKey}`, err);
    
    // Attempt logging failed notification record for history tracking
    try {
      notificationRecord.status = "failed";
      await supabase.from("notifications").insert(notificationRecord);
    } catch (dbErr) {
      console.error("Failed to insert failed notification log record", dbErr);
    }

    return { success: false, error: err.message || String(err) };
  }
}
