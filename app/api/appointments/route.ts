import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAppointment, rescheduleAppointment, cancelAppointment } from "@/services/appointments/booking";
import { detokenizePII } from "@/lib/tokenizer";

export const dynamic = "force-dynamic";

/**
 * GET: Fetches all appointments, resolves lead/customer names (with detokenization), and returns them.
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Fetch appointments
    const { data: appts, error } = await supabase
      .from("appointments")
      .select("*, leads(*)")
      .order("start_time", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Process names
    const processedAppts = await Promise.all(
      (appts || []).map(async (appt) => {
        const lead = appt.leads;
        let clientName = "Valued Client";
        if (lead) {
          const rawName = lead.name_token ? await detokenizePII(lead.name_token) : null;
          clientName = rawName || `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "Valued Client";
        }
        return {
          ...appt,
          client_name: clientName || "Valued Client",
        };
      })
    );

    return NextResponse.json({ data: processedAppts });
  } catch (error: any) {
    console.error("[APPOINTMENTS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}

/**
 * POST: Creates a new appointment booking.
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse payload
    const body = await req.json();
    const { lead_id, start_time, end_time, service_type, location, notes, assigned_to } = body;

    if (!lead_id || !start_time || !end_time || !service_type) {
      return NextResponse.json(
        { error: "Missing required parameters: lead_id, start_time, end_time, service_type" },
        { status: 400 }
      );
    }

    // 3. Invoke booking coordinator service
    const result = await createAppointment({
      lead_id,
      start_time,
      end_time,
      service_type,
      location,
      notes,
      assigned_to,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to book slot" }, { status: 500 });
    }

    return NextResponse.json({ data: result.appointment });
  } catch (error: any) {
    console.error("[APPOINTMENTS POST ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}

/**
 * PATCH: Handles rescheduling or cancellations.
 */
export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse payload
    const body = await req.json();
    const { appointmentId, action, start_time, end_time, reason } = body;

    if (!appointmentId || !action) {
      return NextResponse.json(
        { error: "Missing required parameters: appointmentId, action" },
        { status: 400 }
      );
    }

    if (action === "reschedule") {
      if (!start_time || !end_time) {
        return NextResponse.json(
          { error: "Missing parameters for reschedule: start_time, end_time" },
          { status: 400 }
        );
      }
      const result = await rescheduleAppointment(appointmentId, start_time, end_time);
      if (!result.success) {
        return NextResponse.json({ error: result.error || "Failed to reschedule" }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === "cancel") {
      const result = await cancelAppointment(appointmentId, reason);
      if (!result.success) {
        return NextResponse.json({ error: result.error || "Failed to cancel" }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: `Unsupported action type: ${action}` }, { status: 400 });
  } catch (error: any) {
    console.error("[APPOINTMENTS PATCH ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
