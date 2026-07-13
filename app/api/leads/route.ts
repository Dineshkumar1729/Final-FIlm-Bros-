import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";

export const dynamic = "force-dynamic";

/**
 * GET: Fetches all leads, detokenizes their PII contact info, and returns them.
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

    // 2. Fetch leads
    const { data: leads, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Detokenize PII details for each lead
    const processedLeads = await Promise.all(
      (leads || []).map(async (lead) => {
        const clientName = lead.name_token ? (await detokenizePII(lead.name_token)) || "Valued Client" : `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "Valued Client";
        const clientPhone = lead.phone_token ? (await detokenizePII(lead.phone_token)) || lead.phone || "" : lead.phone || "";
        const clientEmail = lead.email_token ? (await detokenizePII(lead.email_token)) || lead.email || "" : lead.email || "";

        return {
          ...lead,
          client_name: clientName || "Valued Client",
          client_phone: clientPhone || "Unspecified",
          client_email: clientEmail || "Unspecified",
        };
      })
    );

    return NextResponse.json({ data: processedLeads });
  } catch (error: any) {
    console.error("[LEADS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}

/**
 * PATCH: Updates status for a specific lead.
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
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json(
        { error: "Missing required parameters: id, status" },
        { status: 400 }
      );
    }

    // 3. Update status in Supabase
    const { data: updatedLead, error } = await supabase
      .from("leads")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: updatedLead });
  } catch (error: any) {
    console.error("[LEADS PATCH ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
