import { createAdminClient } from "@/lib/supabase/server";
import { bookSlot } from "@/lib/calendar";
import { logAction } from "@/lib/audit";
import type { Appointment, AppointmentStatus, FilmType } from "@/types";
import { triggerNotification } from "@/services/notifications/coordinator";

export interface CreateAppointmentInput {
  tenant_id?: string;
  lead_id: string;
  customer_id?: string;
  assigned_to?: string;
  start_time: string;
  end_time: string;
  service_type: FilmType;
  notes?: string;
  location?: string;
}

/**
 * Creates a new appointment, creates a Google Calendar event, updates lead status, and logs timeline event.
 */
export async function createAppointment(input: CreateAppointmentInput): Promise<{ success: boolean; appointment: any; error?: string }> {
  const agentId = "appointment-booking-service";
  const supabase = await createAdminClient();

  try {
    const tenantId = input.tenant_id || "e128f688-9cbe-4244-91de-7e428a772413";
    const leadId = input.lead_id;
    const startTime = new Date(input.start_time);
    const endTime = new Date(input.end_time);
    const durationMinutes = Math.round((endTime.getTime() - startTime.getTime()) / (60 * 1000));

    // 1. Fetch Lead Details to customize the Calendar Event and detokenize name
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (leadError || !lead) {
      throw new Error(`Failed to locate lead associated with appointment: ${leadError?.message || "Not found"}`);
    }

    // Detokenize lead name for Google Calendar summary
    const { detokenizePII } = await import("@/lib/tokenizer");
    const clientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name} ${lead.last_name}`;

    // 2. Book event on Google Calendar / Mock Calendar
    const calendarResult = await bookSlot({
      name: clientName || "Valued Client",
      projectType: input.service_type,
      slotTime: input.start_time,
    });

    if (!calendarResult.success) {
      console.warn("Google Calendar sync failed, saving locally only:", calendarResult.error);
    }

    // 3. Save Appointment locally in the database
    const { data: newAppointment, error: insertError } = await supabase
      .from("appointments")
      .insert({
        tenant_id: tenantId,
        lead_id: leadId,
        customer_id: input.customer_id || null,
        assigned_to: input.assigned_to || null,
        start_time: input.start_time,
        end_time: input.end_time,
        duration_minutes: durationMinutes,
        service_type: input.service_type,
        notes: input.notes || null,
        location: input.location || "Toronto Shop",
        status: "scheduled" as AppointmentStatus,
        google_event_id: calendarResult.eventId || null,
        reminder_sent_24h: false,
        reminder_sent_1h: false,
      })
      .select("*")
      .single();

    if (insertError) {
      throw insertError;
    }

    // 4. Update Lead Status to appointment_set
    await supabase
      .from("leads")
      .update({ status: "appointment_set" })
      .eq("id", leadId);

    // 5. Create timeline events
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: leadId,
        customer_id: input.customer_id || null,
        event_type: "appointment_created",
        title: "Appointment Created",
        description: `Scheduled ${input.service_type} for ${startTime.toLocaleString("en-US", { timeZone: "America/New_York" })}.`,
        actor_type: "system",
        metadata: {
          appointment_id: newAppointment.id,
          google_event_id: calendarResult.eventId,
        },
      });

    logAction({
      agentId,
      actionType: "appointment_created",
      recordId: newAppointment.id,
      recordTable: "appointments",
      actor: "agent",
      outcome: `Created appointment ID ${newAppointment.id} matching lead ID ${leadId}`,
    });

    // 6. Trigger transactional notifications (to client and assigned staff)
    const formattedTime = new Date(input.start_time).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const variables = {
      client_name: clientName || "Valued Client",
      service_type: input.service_type,
      appointment_time: formattedTime,
      location: input.location || "our Film Bros Facility",
    };

    // Client SMS confirmation
    if (lead.phone_token) {
      await triggerNotification({
        leadId: leadId,
        channel: "sms",
        templateKey: "appointment_created_sms",
        variables,
      });
    }

    // Client Email confirmation
    if (lead.email_token) {
      await triggerNotification({
        leadId: leadId,
        channel: "email",
        templateKey: "appointment_created_email_body",
        variables,
      });
    }

    // Staff In-App notification
    if (input.assigned_to) {
      await triggerNotification({
        userId: input.assigned_to,
        leadId: leadId,
        channel: "in_app",
        templateKey: "appointment_created_sms",
        variables,
      });
    }

    return { success: true, appointment: newAppointment };
  } catch (error: any) {
    console.error("Create Appointment Error:", error);
    return { success: false, appointment: null, error: error.message || String(error) };
  }
}

/**
 * Cancels an appointment locally, cancels the calendar sync, updates lead status, and logs event.
 */
export async function cancelAppointment(appointmentId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
  const agentId = "appointment-booking-service";
  const supabase = await createAdminClient();

  try {
    // 1. Fetch Appointment record
    const { data: appointment, error: fetchError } = await supabase
      .from("appointments")
      .select("*")
      .eq("id", appointmentId)
      .single();

    if (fetchError || !appointment) {
      throw new Error(`Appointment not found: ${fetchError?.message || "Not found"}`);
    }

    // 2. Cancel on Google Calendar if sync id exists
    if (appointment.google_event_id) {
      const TEST_MODE = process.env.TEST_MODE === "true";
      if (TEST_MODE) {
        console.log(`[TEST MODE CALENDAR] Cancelled Event: ${appointment.google_event_id}`);
      } else {
        try {
          const { getGoogleAccessToken } = await import("@/lib/calendar");
          const accessToken = await getGoogleAccessToken();
          await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${appointment.google_event_id}`, {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          });
        } catch (calErr) {
          console.error("Google Calendar cancellation failed:", calErr);
        }
      }
    }

    // 3. Update appointment status locally
    const { error: updateError } = await supabase
      .from("appointments")
      .update({ status: "cancelled" as AppointmentStatus })
      .eq("id", appointmentId);

    if (updateError) throw updateError;

    // 4. Update Lead Status back to qualified or contacted
    await supabase
      .from("leads")
      .update({ status: "contacted" })
      .eq("id", appointment.lead_id);

    // 5. Add timeline event for cancellation
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: appointment.lead_id,
        customer_id: appointment.customer_id,
        event_type: "appointment_cancelled",
        title: "Appointment Cancelled",
        description: reason || "Cancelled by client/manager.",
        actor_type: "system",
        metadata: {
          appointment_id: appointmentId,
          reason,
        },
      });

    logAction({
      agentId,
      actionType: "appointment_cancelled",
      recordId: appointmentId,
      recordTable: "appointments",
      actor: "agent",
      outcome: `Cancelled appointment ID ${appointmentId}`,
    });

    // Fetch Lead to get client details for notification dispatch
    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", appointment.lead_id)
      .single();

    if (lead) {
      const { detokenizePII } = await import("@/lib/tokenizer");
      const clientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name} ${lead.last_name}`;
      const formattedTime = new Date(appointment.start_time).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      const variables = {
        client_name: clientName || "Valued Client",
        service_type: appointment.service_type,
        appointment_time: formattedTime,
        reason: reason || "No reason specified",
      };

      // Client SMS cancel alert
      if (lead.phone_token) {
        await triggerNotification({
          leadId: appointment.lead_id,
          channel: "sms",
          templateKey: "appointment_cancelled_sms",
          variables,
        });
      }

      // Client Email cancel alert
      if (lead.email_token) {
        await triggerNotification({
          leadId: appointment.lead_id,
          channel: "email",
          templateKey: "appointment_cancelled_email_body",
          variables,
        });
      }

      // Staff In-App cancel alert
      if (appointment.assigned_to) {
        await triggerNotification({
          userId: appointment.assigned_to,
          leadId: appointment.lead_id,
          channel: "in_app",
          templateKey: "appointment_cancelled_sms",
          variables,
        });
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error("Cancel Appointment Error:", error);
    return { success: false, error: error.message || String(error) };
  }
}

/**
 * Reschedules an appointment to a new time window and syncs changes to Google Calendar.
 */
export async function rescheduleAppointment(
  appointmentId: string,
  newStartTime: string,
  newEndTime: string
): Promise<{ success: boolean; error?: string }> {
  const agentId = "appointment-booking-service";
  const supabase = await createAdminClient();

  try {
    // 1. Fetch Appointment record
    const { data: appointment, error: fetchError } = await supabase
      .from("appointments")
      .select("*")
      .eq("id", appointmentId)
      .single();

    if (fetchError || !appointment) {
      throw new Error(`Appointment not found: ${fetchError?.message || "Not found"}`);
    }

    const start = new Date(newStartTime);
    const end = new Date(newEndTime);
    const durationMinutes = Math.round((end.getTime() - start.getTime()) / (60 * 1000));

    // 2. Update Google Calendar event details
    if (appointment.google_event_id) {
      const TEST_MODE = process.env.TEST_MODE === "true";
      if (TEST_MODE) {
        console.log(`[TEST MODE CALENDAR] Rescheduled Event ID ${appointment.google_event_id} to ${start.toLocaleString()}`);
      } else {
        try {
          const { getGoogleAccessToken } = await import("@/lib/calendar");
          const accessToken = await getGoogleAccessToken();
          await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${appointment.google_event_id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              start: { dateTime: start.toISOString(), timeZone: "America/New_York" },
              end: { dateTime: end.toISOString(), timeZone: "America/New_York" },
            }),
          });
        } catch (calErr) {
          console.error("Google Calendar rescheduling failed:", calErr);
        }
      }
    }

    // 3. Update appointment locally
    const { error: updateError } = await supabase
      .from("appointments")
      .update({
        start_time: newStartTime,
        end_time: newEndTime,
        duration_minutes: durationMinutes,
        status: "scheduled" as AppointmentStatus,
      })
      .eq("id", appointmentId);

    if (updateError) throw updateError;

    // 4. Log timeline event
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: appointment.lead_id,
        customer_id: appointment.customer_id,
        event_type: "appointment_confirmed",
        title: "Appointment Rescheduled",
        description: `New schedule: ${start.toLocaleString("en-US", { timeZone: "America/New_York" })}.`,
        actor_type: "system",
        metadata: {
          appointment_id: appointmentId,
          new_start_time: newStartTime,
          new_end_time: newEndTime,
        },
      });

    logAction({
      agentId,
      actionType: "appointment_rescheduled",
      recordId: appointmentId,
      recordTable: "appointments",
      actor: "agent",
      outcome: `Rescheduled appointment ID ${appointmentId} to ${newStartTime}`,
    });

    // Fetch Lead to get client details for notification dispatch
    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", appointment.lead_id)
      .single();

    if (lead) {
      const { detokenizePII } = await import("@/lib/tokenizer");
      const clientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name} ${lead.last_name}`;
      const formattedTime = new Date(newStartTime).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      const variables = {
        client_name: clientName || "Valued Client",
        service_type: appointment.service_type,
        appointment_time: formattedTime,
        location: appointment.location || "our Film Bros Facility",
      };

      // Client SMS rescheduled alert
      if (lead.phone_token) {
        await triggerNotification({
          leadId: appointment.lead_id,
          channel: "sms",
          templateKey: "appointment_rescheduled_sms",
          variables,
        });
      }

      // Client Email rescheduled alert
      if (lead.email_token) {
        await triggerNotification({
          leadId: appointment.lead_id,
          channel: "email",
          templateKey: "appointment_rescheduled_email_body",
          variables,
        });
      }

      // Staff In-App rescheduled alert
      if (appointment.assigned_to) {
        await triggerNotification({
          userId: appointment.assigned_to,
          leadId: appointment.lead_id,
          channel: "in_app",
          templateKey: "appointment_rescheduled_sms",
          variables,
        });
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error("Reschedule Appointment Error:", error);
    return { success: false, error: error.message || String(error) };
  }
}
