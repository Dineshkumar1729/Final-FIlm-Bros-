import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET: Fetches all campaigns and computes performance ROI.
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

    // 2. Fetch campaigns
    const { data: campaigns, error } = await supabase
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Compute ROI metrics
    const processedCampaigns = (campaigns || []).map((c) => {
      const budget = Number(c.budget) || 0;
      const spend = Number(c.spend) || 0;
      const revenue = Number(c.revenue_attributed) || 0;

      // ROI = ((Revenue - Spend) / Spend) * 100
      let roi = 0;
      if (spend > 0) {
        roi = ((revenue - spend) / spend) * 100;
      }

      return {
        ...c,
        budget,
        spend,
        revenue_attributed: revenue,
        roi,
      };
    });

    return NextResponse.json({ data: processedCampaigns });
  } catch (error: any) {
    console.error("[CAMPAIGNS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}

/**
 * POST: Creates a new marketing campaign.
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
    const { name, type, budget, spend, status, start_date } = body;

    if (!name || !type) {
      return NextResponse.json(
        { error: "Missing required parameters: name, type" },
        { status: 400 }
      );
    }

    // 3. Insert record
    const { data: newCampaign, error } = await supabase
      .from("campaigns")
      .insert({
        name,
        type,
        budget: Number(budget) || 0,
        spend: Number(spend) || 0,
        status: status || "draft",
        start_date: start_date || new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: newCampaign });
  } catch (error: any) {
    console.error("[CAMPAIGNS POST ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
