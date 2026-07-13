import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";

export const dynamic = "force-dynamic";

/**
 * GET: Fetches converted customers and joins TintWiz job sync details.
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

    // 2. Fetch customers joined with tintwiz jobs and leads
    const { data: customers, error } = await supabase
      .from("customers")
      .select("*, tintwiz_jobs(*), leads(*)")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Process detokenization
    const processedCustomers = await Promise.all(
      (customers || []).map(async (c) => {
        let name = `${c.first_name || ""} ${c.last_name || ""}`.trim();
        let phone = c.phone || "";
        let email = c.email || "";

        // Fallback to linked lead details if present
        const lead = c.leads;
        if (lead) {
          name = lead.name_token ? (await detokenizePII(lead.name_token)) || name : name;
          phone = lead.phone_token ? (await detokenizePII(lead.phone_token)) || phone : phone;
          email = lead.email_token ? (await detokenizePII(lead.email_token)) || email : email;
        }

        return {
          ...c,
          client_name: name || "Valued Customer",
          client_phone: phone || "Unspecified",
          client_email: email || "Unspecified",
        };
      })
    );

    return NextResponse.json({ data: processedCustomers });
  } catch (error: any) {
    console.error("[CUSTOMERS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
