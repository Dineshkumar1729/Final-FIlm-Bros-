import { createAdminClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";
import { sendSMS, sendEmail } from "@/lib/sender";
import { createAppointment } from "@/services/appointments/booking";
import { logAction } from "@/lib/audit";
import type { ApprovalItemType, ApprovalStatus } from "@/types";

export interface ApprovalDecisionInput {
  approvalId: string;
  reviewerId: string;
  decision: "approved" | "rejected" | "edited";
  editedContent?: string;
  rejectionReason?: string;
}

/**
 * Inserts a new draft action into the approval queue.
 */
export async function queueForApproval(params: {
  tenantId?: string;
  type: ApprovalItemType;
  leadId?: string;
  title: string;
  aiContent: string;
  metadata?: Record<string, any>;
  expiresInHours?: number;
}): Promise<any> {
  const supabase = await createAdminClient();
  const tenantId = params.tenantId || "e128f688-9cbe-4244-91de-7e428a772413";
  const expiresAt = params.expiresInHours
    ? new Date(Date.now() + params.expiresInHours * 60 * 60 * 1000).toISOString()
    : null;

  const { data, error } = await supabase
    .from("approval_queue")
    .insert({
      tenant_id: tenantId,
      type: params.type,
      lead_id: params.leadId || null,
      title: params.title,
      ai_content: params.aiContent,
      status: "pending" as ApprovalStatus,
      metadata: params.metadata || {},
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  // Log timeline event for AI drafting
  if (params.leadId) {
    await supabase.from("timeline_events").insert({
      lead_id: params.leadId,
      event_type: "ai_action",
      title: `AI Drafted ${params.type.replace("_", " ")}`,
      description: `Drafted: "${params.title}". Awaiting human review.`,
      actor_type: "ai",
      metadata: { approval_id: data.id },
    });
  }

  return data;
}

/**
 * Processes a human reviewer decision on an approval queue item.
 */
export async function processApprovalDecision(input: ApprovalDecisionInput): Promise<{ success: boolean; error?: string }> {
  const agentId = "approval-coordinator-service";
  const supabase = await createAdminClient();

  try {
    // 1. Fetch approval item
    const { data: item, error: fetchError } = await supabase
      .from("approval_queue")
      .select("*")
      .eq("id", input.approvalId)
      .single();

    if (fetchError || !item) {
      throw new Error(`Approval item not found: ${fetchError?.message || "Not found"}`);
    }

    if (item.status !== "pending") {
      throw new Error(`Approval item is already in status: ${item.status}`);
    }

    const finalContent = input.decision === "rejected"
      ? null
      : input.decision === "edited"
      ? input.editedContent || item.ai_content
      : item.ai_content;

    // 2. Update status of the approval queue item
    const { error: updateError } = await supabase
      .from("approval_queue")
      .update({
        status: input.decision,
        edited_content: input.decision === "edited" ? input.editedContent : null,
        final_content: finalContent,
        reviewed_by: input.reviewerId,
        reviewed_at: new Date().toISOString(),
        rejection_reason: input.decision === "rejected" ? input.rejectionReason : null,
      })
      .eq("id", input.approvalId);

    if (updateError) throw updateError;

    // 3. If rejected, log and return
    if (input.decision === "rejected") {
      if (item.metadata?.follow_up_queue_id) {
        await supabase
          .from("follow_up_queue")
          .update({
            status: "failed",
            skip_reason: input.rejectionReason || "Rejected by reviewer",
          })
          .eq("id", item.metadata.follow_up_queue_id);
      }

      if (item.lead_id) {
        await supabase.from("timeline_events").insert({
          lead_id: item.lead_id,
          event_type: "human_override",
          title: "AI Action Rejected",
          description: `Action "${item.title}" was rejected. Reason: ${input.rejectionReason || "No reason specified."}`,
          actor_type: "human",
          actor_id: input.reviewerId,
          metadata: { approval_id: input.approvalId, reason: input.rejectionReason },
        });
      }

      logAction({
        agentId,
        actionType: "approval_rejected",
        recordId: input.approvalId,
        recordTable: "approval_queue",
        actor: "agent",
        outcome: `Rejected AI action: ${item.title}`,
      });

      return { success: true };
    }

    // 4. If approved or edited, execute the deferred action
    let actionExecuted = false;
    let executionError: string | undefined;

    if (item.type === "sms_draft") {
      if (!item.lead_id) throw new Error("SMS draft requires an associated Lead ID");

      // Fetch lead details for recipient number
      const { data: lead } = await supabase.from("leads").select("*").eq("id", item.lead_id).single();
      if (!lead) throw new Error("Lead associated with SMS draft not found");

      const recipientPhone = lead.phone_token ? await detokenizePII(lead.phone_token) : lead.phone;
      if (!recipientPhone) throw new Error("Lead recipient phone number not found");

      const smsResult = await sendSMS(recipientPhone, finalContent || "", agentId);
      if (smsResult.success) {
        actionExecuted = true;
        // Insert message log row in public.messages
        await supabase.from("messages").insert({
          tenant_id: item.tenant_id,
          lead_id: item.lead_id,
          channel: "sms",
          direction: "outbound",
          from: process.env.TWILIO_PHONE_NUMBER || "+16472609544",
          to: recipientPhone,
          body: finalContent || "",
          status: "sent",
          twilio_sid: smsResult.messageId,
          ai_drafted: true,
          approved_by: input.reviewerId,
          sent_at: new Date().toISOString(),
        });

        // Update follow_up_queue if linked
        if (item.metadata?.follow_up_queue_id) {
          await supabase
            .from("follow_up_queue")
            .update({
              status: "sent",
              sent_at: new Date().toISOString(),
              approved_content: finalContent,
            })
            .eq("id", item.metadata.follow_up_queue_id);
        }
      } else {
        executionError = smsResult.error;
      }
    } else if (item.type === "email_draft") {
      if (!item.lead_id) throw new Error("Email draft requires an associated Lead ID");

      const { data: lead } = await supabase.from("leads").select("*").eq("id", item.lead_id).single();
      if (!lead) throw new Error("Lead associated with Email draft not found");

      const recipientEmail = lead.email_token ? await detokenizePII(lead.email_token) : lead.email;
      if (!recipientEmail) throw new Error("Lead recipient email address not found");

      const emailResult = await sendEmail(recipientEmail, item.title, finalContent || "", agentId);
      if (emailResult.success) {
        actionExecuted = true;
        await supabase.from("messages").insert({
          tenant_id: item.tenant_id,
          lead_id: item.lead_id,
          channel: "email",
          direction: "outbound",
          from: "no-reply@filmbros.ca",
          to: recipientEmail,
          body: finalContent || "",
          status: "sent",
          twilio_sid: emailResult.id,
          ai_drafted: true,
          approved_by: input.reviewerId,
          sent_at: new Date().toISOString(),
        });

        // Update follow_up_queue if linked
        if (item.metadata?.follow_up_queue_id) {
          await supabase
            .from("follow_up_queue")
            .update({
              status: "sent",
              sent_at: new Date().toISOString(),
              approved_content: finalContent,
            })
            .eq("id", item.metadata.follow_up_queue_id);
        }
      } else {
        executionError = emailResult.error;
      }
    } else if (item.type === "appointment_booking") {
      if (!item.lead_id) throw new Error("Appointment booking requires an associated Lead ID");
      
      const apptMeta = item.metadata || {};
      const apptResult = await createAppointment({
        tenant_id: item.tenant_id,
        lead_id: item.lead_id,
        start_time: apptMeta.start_time,
        end_time: apptMeta.end_time,
        service_type: apptMeta.service_type || "ceramic_tint",
        notes: `${apptMeta.notes || ""}\n(AI draft approved by reviewer)`.trim(),
        location: apptMeta.location,
      });

      if (apptResult.success) {
        actionExecuted = true;
      } else {
        executionError = apptResult.error;
      }
    } else {
      // For general quotes, other actions, mark as executed directly (simulation)
      actionExecuted = true;
    }

    if (!actionExecuted) {
      throw new Error(`Failed to execute approved action: ${executionError || "Unknown error"}`);
    }

    // 5. Log timeline event and audit logs for successful approval/override
    if (item.lead_id) {
      const isEdited = input.decision === "edited";
      await supabase.from("timeline_events").insert({
        lead_id: item.lead_id,
        event_type: isEdited ? "human_override" : "ai_action",
        title: isEdited ? "AI Action Edited & Sent" : "AI Action Approved & Sent",
        description: `Action "${item.title}" approved by reviewer. Content: "${finalContent}"`,
        actor_type: "human",
        actor_id: input.reviewerId,
        metadata: { approval_id: input.approvalId, original_content: item.ai_content },
      });
    }

    logAction({
      agentId,
      actionType: input.decision === "edited" ? "approval_edited_success" : "approval_approved_success",
      recordId: input.approvalId,
      recordTable: "approval_queue",
      actor: "agent",
      outcome: `Successfully executed reviewed AI action: ${item.title}`,
    });

    return { success: true };
  } catch (error: any) {
    console.error("Process Approval Decision Error:", error);
    return { success: false, error: error.message || String(error) };
  }
}
