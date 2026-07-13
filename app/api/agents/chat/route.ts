import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { OrchestratorAgent } from "@/agents/orchestrator";

export const dynamic = "force-dynamic";

/**
 * POST: Handles conversation messages, routing them through the LangGraph-style Multi-Agent Orchestrator.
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

    // 2. Parse request payload
    const body = await req.json();
    const { message, context } = body;

    if (!message) {
      return NextResponse.json(
        { error: "Missing required parameter: message" },
        { status: 400 }
      );
    }

    // 3. Instantiate and run orchestrator
    const agent = new OrchestratorAgent();
    const result = await agent.processChatMessage(message, context);

    return NextResponse.json({ data: result });
  } catch (error: any) {
    console.error("[AGENTS CHAT ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
