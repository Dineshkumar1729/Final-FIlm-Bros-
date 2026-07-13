import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";

export const dynamic = "force-dynamic";

/**
 * GET: Fetches calls history log and detokenizes client names.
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

    // 2. Fetch calls records
    const { data: calls, error } = await supabase
      .from("calls")
      .select("*, leads(*)")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Process detokenization
    const processedCalls = await Promise.all(
      (calls || []).map(async (c) => {
        const lead = c.leads;
        let clientName = "Inbound Caller";
        if (lead) {
          const rawName = lead.name_token ? await detokenizePII(lead.name_token) : null;
          clientName = rawName || `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "Inbound Caller";
        }
        return {
          ...c,
          client_name: clientName || "Inbound Caller",
        };
      })
    );

    return NextResponse.json({ data: processedCalls });
  } catch (error: any) {
    console.error("[CALLS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
