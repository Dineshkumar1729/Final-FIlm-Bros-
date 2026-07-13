import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { processApprovalDecision } from "@/services/approvals/coordinator";

export const dynamic = 'force-dynamic';

/**
 * GET: Retrieves approval queue items filtered by status and type.
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Authenticate Requesting User
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Extract Query Filters
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "pending";
    const type = searchParams.get("type");

    let query = supabase
      .from("approval_queue")
      .select("*, leads(*)")
      .eq("status", status)
      .order("created_at", { ascending: false });

    if (type) {
      query = query.eq("type", type);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error: any) {
    console.error("[APPROVALS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}

/**
 * POST: Submits a reviewer's decision on a pending approval item.
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Authenticate Requesting User
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse payload
    const body = await req.json();
    const { approvalId, decision, editedContent, rejectionReason } = body;

    if (!approvalId || !decision) {
      return NextResponse.json(
        { error: "Missing required parameters: approvalId and decision" },
        { status: 400 }
      );
    }

    // 3. Process the approval decision
    const syncResult = await processApprovalDecision({
      approvalId,
      reviewerId: user.id,
      decision,
      editedContent,
      rejectionReason,
    });

    if (!syncResult.success) {
      return NextResponse.json(
        { error: syncResult.error || "Failed to process decision" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Action successfully processed as ${decision}`,
    });
  } catch (error: any) {
    console.error("[APPROVALS POST ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
