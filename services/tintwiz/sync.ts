import { createAdminClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";
import { createTintWizContact, createTintWizJob, getTintWizJob } from "@/lib/tintwiz";
import { logAction } from "@/lib/audit";
import type { FilmType } from "@/types";
import { triggerNotification } from "@/services/notifications/coordinator";

export interface SyncLeadResult {
  success: boolean;
  tintwizCustomerId?: string;
  tintwizJobId?: string;
  error?: string;
}

/**
 * Synchronizes a Lead to TintWiz (creating a contact and creating a job).
 */
export async function syncLeadToTintWiz(leadId: string): Promise<SyncLeadResult> {
  const agentId = "tintwiz-sync-service";
  const supabase = await createAdminClient();

  try {
    // 1. Fetch lead details
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (leadError || !lead) {
      throw new Error(`Lead not found: ${leadError?.message || "Not found"}`);
    }

    // 2. Detokenize PII data for TintWiz ingestion
    const clientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name} ${lead.last_name}`;
    const clientEmail = lead.email_token ? await detokenizePII(lead.email_token) : lead.email;
    const clientPhone = lead.phone_token ? await detokenizePII(lead.phone_token) : lead.phone;

    let tintwizCustomerId = lead.tintwiz_customer_id;

    // 3. Create TintWiz Contact if not already linked
    if (!tintwizCustomerId) {
      const contactResult = await createTintWizContact({
        name: clientName || "Valued Client",
        email: clientEmail || undefined,
        phone: clientPhone || undefined,
      });
      tintwizCustomerId = contactResult.id;

      // Update lead with TintWiz customer ID
      await supabase
        .from("leads")
        .update({ tintwiz_customer_id: tintwizCustomerId })
        .eq("id", leadId);
    }

    // 4. Create TintWiz Job
    const vehicleDetails = `${lead.vehicle_year || ""} ${lead.vehicle_make || ""} ${lead.vehicle_model || ""}`.trim();
    const serviceType = (lead.film_type || "other") as FilmType;
    const jobNotes = `Urgency: ${lead.urgency || "Not Specified"}\nBudget: $${lead.budget_min || 0} - $${lead.budget_max || 0}\nNotes: ${lead.notes || ""}`;

    const jobResult = await createTintWizJob({
      customerId: tintwizCustomerId,
      serviceType,
      vehicleDetails: vehicleDetails || undefined,
      notes: jobNotes,
    });

    const tintwizJobId = jobResult.id;

    // 5. Insert or update the local public.tintwiz_jobs record
    const { error: upsertError } = await supabase
      .from("tintwiz_jobs")
      .upsert(
        {
          tenant_id: lead.tenant_id,
          lead_id: leadId,
          tintwiz_job_id: tintwizJobId,
          tintwiz_customer_id: tintwizCustomerId,
          status: jobResult.status,
          estimate_total: jobResult.estimateTotal || 0,
          invoice_total: jobResult.invoiceTotal || 0,
          job_date: jobResult.jobDate ? jobResult.jobDate : null,
          sync_status: "synced",
          raw_data: (jobResult.rawData as any) || {},
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: "tintwiz_job_id" }
      );

    if (upsertError) {
      throw upsertError;
    }

    // 6. Log timeline event
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: leadId,
        event_type: "tintwiz_sync",
        title: "Synced to TintWiz",
        description: `Successfully created TintWiz Customer ID ${tintwizCustomerId} and Job ID ${tintwizJobId}.`,
        actor_type: "system",
        metadata: {
          tintwiz_customer_id: tintwizCustomerId,
          tintwiz_job_id: tintwizJobId,
        },
      });

    logAction({
      agentId,
      actionType: "tintwiz_synced",
      recordId: leadId,
      recordTable: "leads",
      actor: "agent",
      outcome: `Successfully synced lead ${leadId} to TintWiz contact ${tintwizCustomerId} and job ${tintwizJobId}`,
    });

    return {
      success: true,
      tintwizCustomerId,
      tintwizJobId,
    };
  } catch (error: any) {
    console.error("TintWiz Sync Error:", error);

    // Save failure status to database if leadId is valid
    try {
      const { data: lead } = await supabase.from("leads").select("tenant_id").eq("id", leadId).single();
      if (lead) {
        await supabase.from("tintwiz_jobs").insert({
          tenant_id: lead.tenant_id,
          lead_id: leadId,
          tintwiz_job_id: `failed_sync_${Date.now()}`,
          tintwiz_customer_id: "failed",
          status: "failed",
          sync_status: "failed",
          raw_data: { error: error.message || String(error) },
        });

        await supabase.from("timeline_events").insert({
          lead_id: leadId,
          event_type: "tintwiz_sync",
          title: "TintWiz Sync Failed",
          description: error.message || String(error),
          actor_type: "system",
          metadata: { error: error.message },
        });
      }
    } catch (dbErr) {
      console.error("Failed to log TintWiz Sync failure in DB:", dbErr);
    }

    logAction({
      agentId,
      actionType: "tintwiz_sync_failed",
      recordId: leadId,
      recordTable: "leads",
      actor: "agent",
      outcome: `Failed to sync lead ${leadId} to TintWiz: ${error.message || String(error)}`,
    });

    return {
      success: false,
      error: error.message || String(error),
    };
  }
}

/**
 * Syncs job details from TintWiz and updates customer status and timeline events.
 */
export async function syncJobStatusFromTintWiz(tintwizJobId: string): Promise<{ success: boolean; status?: string; error?: string }> {
  const agentId = "tintwiz-sync-service";
  const supabase = await createAdminClient();

  try {
    // 1. Fetch job from TintWiz
    const twJob = await getTintWizJob(tintwizJobId);

    // 2. Fetch local job record
    const { data: localJob, error: localJobErr } = await supabase
      .from("tintwiz_jobs")
      .select("*")
      .eq("tintwiz_job_id", tintwizJobId)
      .single();

    if (localJobErr || !localJob) {
      throw new Error(`Local TintWiz job record not found: ${localJobErr?.message || "Not found"}`);
    }

    // 3. Update local job status and values
    const prevStatus = localJob.status;
    const { error: updateJobErr } = await supabase
      .from("tintwiz_jobs")
      .update({
        status: twJob.status,
        estimate_total: twJob.estimateTotal || localJob.estimate_total,
        invoice_total: twJob.invoiceTotal || localJob.invoice_total,
        job_date: twJob.jobDate || localJob.job_date,
        raw_data: (twJob.rawData as any) || localJob.raw_data,
        last_synced_at: new Date().toISOString(),
        sync_status: "synced",
      })
      .eq("id", localJob.id);

    if (updateJobErr) throw updateJobErr;

    // 4. Log timeline updates based on state transition
    if (prevStatus !== twJob.status) {
      let eventType = "tintwiz_sync";
      let title = "TintWiz Job Update";
      let description = `Job status updated in TintWiz from "${prevStatus}" to "${twJob.status}".`;

      if (twJob.status === "completed") {
        eventType = "job_completed";
        title = "Job Completed";
        description = `TintWiz job completed. Final Invoice: $${twJob.invoiceTotal}.`;
        
        // Update local lead/customer status to won if won/completed and trigger review request
        if (localJob.lead_id) {
          await supabase.from("leads").update({ status: "won" }).eq("id", localJob.lead_id);

          const { data: lead } = await supabase
            .from("leads")
            .select("first_name, last_name, name_token, film_type")
            .eq("id", localJob.lead_id)
            .single();

            if (lead) {
              const rawClientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name} ${lead.last_name}`;
              const variables = {
                client_name: rawClientName || "Valued Client",
                service_type: lead.film_type || "tinting",
                review_link: "https://g.page/r/film-bros-review/review",
              };

            // Trigger Client review request SMS
            await triggerNotification({
              leadId: localJob.lead_id,
              channel: "sms",
              templateKey: "review_request_sms",
              variables,
            });

            // Trigger Client review request Email
            await triggerNotification({
              leadId: localJob.lead_id,
              channel: "email",
              templateKey: "review_request_email_body",
              variables,
            });
          }
        }
      } else if (twJob.status === "cancelled" || twJob.status === "voided") {
        if (localJob.lead_id) {
          await supabase.from("leads").update({ status: "lost" }).eq("id", localJob.lead_id);
        }
      }

      if (localJob.lead_id) {
        await supabase.from("timeline_events").insert({
          lead_id: localJob.lead_id,
          customer_id: localJob.customer_id,
          event_type: eventType,
          title,
          description,
          actor_type: "system",
          metadata: {
            tintwiz_job_id: tintwizJobId,
            previous_status: prevStatus,
            new_status: twJob.status,
            invoice_total: twJob.invoiceTotal,
          },
        });
      }
    }

    // 5. Track invoice payments
    if (twJob.invoiceTotal && twJob.invoiceTotal > 0 && twJob.status === "completed" && localJob.invoice_total !== twJob.invoiceTotal) {
      if (localJob.lead_id) {
        await supabase.from("timeline_events").insert({
          lead_id: localJob.lead_id,
          customer_id: localJob.customer_id,
          event_type: "payment_received",
          title: "Payment Received",
          description: `Full payment of $${twJob.invoiceTotal} received via TintWiz invoice.`,
          actor_type: "system",
          metadata: {
            tintwiz_job_id: tintwizJobId,
            amount: twJob.invoiceTotal,
          },
        });
      }
    }

    logAction({
      agentId,
      actionType: "tintwiz_job_updated",
      recordId: localJob.id,
      recordTable: "tintwiz_jobs",
      actor: "agent",
      outcome: `Synchronized TintWiz job ID ${tintwizJobId} status: ${twJob.status}`,
    });

    return { success: true, status: twJob.status };
  } catch (error: any) {
    console.error(`Sync Job Status Error for job ${tintwizJobId}:`, error);
    return { success: false, error: error.message || String(error) };
  }
}

/**
 * Background retry service for any failed jobs in public.tintwiz_jobs.
 */
export async function retryFailedSyncs(): Promise<{ processed: number; succeeded: number }> {
  const supabase = await createAdminClient();
  let processed = 0;
  let succeeded = 0;

  try {
    const { data: failedJobs } = await supabase
      .from("tintwiz_jobs")
      .select("*")
      .eq("sync_status", "failed")
      .limit(10);

    if (!failedJobs || failedJobs.length === 0) {
      return { processed: 0, succeeded: 0 };
    }

    for (const job of failedJobs) {
      if (!job.lead_id) continue;
      processed++;
      
      const result = await syncLeadToTintWiz(job.lead_id);
      if (result.success) {
        succeeded++;
        // Delete the dummy/failed sync record that was created
        await supabase.from("tintwiz_jobs").delete().eq("id", job.id);
      }
    }
  } catch (error) {
    console.error("Retry failed syncs exception:", error);
  }

  return { processed, succeeded };
}
