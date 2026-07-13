import { createAdminClient } from "@/lib/supabase/server";
import { tokenizePII } from "@/lib/tokenizer";
import { logAction } from "@/lib/audit";
import type { Lead, LeadSource, LeadStatus } from "@/types";
import { triggerNotification } from "@/services/notifications/coordinator";

export interface IngestLeadInput {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  source: LeadSource;
  source_campaign_id?: string;
  vehicle_type?: string;
  vehicle_year?: number;
  vehicle_make?: string;
  vehicle_model?: string;
  film_type?: string;
  zip_code?: string;
  city?: string;
  province?: string;
  urgency?: "asap" | "within_week" | "within_month" | "no_rush";
  is_commercial?: boolean;
  budget_min?: number;
  budget_max?: number;
  notes?: string;
  raw_payload?: Record<string, unknown>;
}

/**
 * Ingests a new lead through the validation, deduplication, assignment, and logging pipeline.
 * Returns the created lead ID and assignment information.
 */
export async function ingestLead(input: IngestLeadInput): Promise<{ success: boolean; leadId: string; assignedTo: string | null; duplicate: boolean }> {
  const agentId = "lead-ingestion-service";
  const supabase = await createAdminClient();

  try {
    // 1. Inputs validation and formatting
    const firstName = input.first_name?.trim() || "";
    const lastName = input.last_name?.trim() || "";
    const email = input.email?.trim() || "";
    const phone = input.phone?.trim() || "";
    const source = input.source;

    if (!source) {
      throw new Error("Lead source is required");
    }

    // 2. Tokenize PII fields for security and matching
    const nameToken = `${firstName} ${lastName}`.trim() ? await tokenizePII(`${firstName} ${lastName}`.trim(), "name") : null;
    const phoneToken = phone ? await tokenizePII(phone, "phone") : null;
    const emailToken = email ? await tokenizePII(email, "email") : null;

    // 3. Deduplication (checks identical source + phone/email within last 5 minutes)
    if (phoneToken || emailToken) {
      let query = supabase
        .from("leads")
        .select("id, assigned_to")
        .eq("source", source)
        .gt("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString());

      if (phoneToken) {
        query = query.eq("phone_token", phoneToken);
      } else if (emailToken) {
        query = query.eq("email_token", emailToken);
      }

      const { data: duplicateLead } = await query.maybeSingle();

      if (duplicateLead) {
        logAction({
          agentId,
          actionType: "intake_duplicate_skipped",
          recordId: duplicateLead.id,
          recordTable: "leads",
          actor: "agent",
          outcome: `Skipped duplicate lead. Existing ID: ${duplicateLead.id}`,
        });

        return {
          success: true,
          leadId: duplicateLead.id,
          assignedTo: duplicateLead.assigned_to || null,
          duplicate: true,
        };
      }
    }

    // 4. Automated Lead Assignment (Round-robin logic based on load)
    let assignedTo: string | null = null;
    const { data: salesReps } = await supabase
      .from("users")
      .select("id")
      .eq("role", "sales_rep")
      .eq("is_active", true);

    if (salesReps && salesReps.length > 0) {
      const repCounts = await Promise.all(
        salesReps.map(async (rep) => {
          const { count } = await supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("assigned_to", rep.id);
          return { id: rep.id, count: count || 0 };
        })
      );

      // Sort ascending by current load
      repCounts.sort((a, b) => a.count - b.count);
      assignedTo = repCounts[0]?.id || null;
    }

    // 5. Insert Lead into Database
    const { data: newLead, error: insertError } = await supabase
      .from("leads")
      .insert({
        first_name: firstName,
        last_name: lastName,
        email: email || null,
        phone: phone || null,
        name_token: nameToken,
        phone_token: phoneToken,
        email_token: emailToken,
        source,
        source_campaign_id: input.source_campaign_id || null,
        vehicle_type: input.vehicle_type || null,
        vehicle_year: input.vehicle_year || null,
        vehicle_make: input.vehicle_make || null,
        vehicle_model: input.vehicle_model || null,
        film_type: input.film_type || null,
        zip_code: input.zip_code || null,
        city: input.city || null,
        province: input.province || null,
        urgency: input.urgency || null,
        is_commercial: input.is_commercial || false,
        budget_min: input.budget_min || 0,
        budget_max: input.budget_max || 0,
        assigned_to: assignedTo,
        status: "new" as LeadStatus,
        raw_payload: input.raw_payload || {},
        notes: input.notes || null,
      })
      .select("id")
      .single();

    if (insertError) {
      throw insertError;
    }

    const leadId = newLead.id;

    // 6. Log timeline event for lead creation
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: leadId,
        event_type: "lead_created",
        title: "Lead Created",
        description: `Lead ingested successfully from source: ${source}`,
        actor_type: "system",
        metadata: {
          source,
          assigned_to: assignedTo,
        },
      });

    // 7. Notify assigned sales rep (or manager if no rep is assigned)
    if (assignedTo) {
      const { data: rep } = await supabase
        .from("users")
        .select("full_name")
        .eq("id", assignedTo)
        .single();
      const repName = rep?.full_name || "Sales Representative";
      const vehicleDetails = `${input.vehicle_year || ""} ${input.vehicle_make || ""} ${input.vehicle_model || ""}`.trim() || "unspecified vehicle";

      const variables = {
        rep_name: repName,
        client_name: `${firstName} ${lastName}`.trim(),
        client_phone: phone || "unspecified",
        client_email: email || "unspecified",
        vehicle_details: vehicleDetails,
        film_type: input.film_type || "unspecified",
        source: source,
      };

      // Trigger In-App notification
      await triggerNotification({
        userId: assignedTo,
        leadId,
        channel: "in_app",
        templateKey: "lead_assigned_sms",
        variables,
      });

      // Trigger Email notification to Rep
      await triggerNotification({
        userId: assignedTo,
        leadId,
        channel: "email",
        templateKey: "lead_assigned_email_body",
        variables,
      });
    } else {
      // Notify admins / managers
      const { data: managers } = await supabase
        .from("users")
        .select("id")
        .in("role", ["admin", "manager"])
        .eq("is_active", true);

      if (managers && managers.length > 0) {
        for (const m of managers) {
          await triggerNotification({
            userId: m.id,
            leadId,
            channel: "in_app",
            templateKey: "lead_assigned_sms",
            variables: {
              rep_name: "Administrator",
              client_name: `${firstName} ${lastName}`.trim(),
              vehicle_details: `${input.vehicle_year || ""} ${input.vehicle_make || ""} ${input.vehicle_model || ""}`.trim() || "unspecified vehicle",
              film_type: input.film_type || "unspecified",
            },
          });
        }
      }
    }

    logAction({
      agentId,
      actionType: "lead_captured",
      recordId: leadId,
      recordTable: "leads",
      actor: "agent",
      outcome: `Successfully ingested lead ID ${leadId} and allocated to rep ${assignedTo || "unassigned"}`,
    });

    return {
      success: true,
      leadId,
      assignedTo,
      duplicate: false,
    };
  } catch (error: any) {
    console.error("Lead Ingestion Service Error:", error);
    logAction({
      agentId,
      actionType: "lead_intake_error",
      actor: "agent",
      outcome: "Failed in lead ingestion pipeline",
      errorMessage: error.message || String(error),
    });
    throw error;
  }
}
