import { NextResponse } from "next/server";
import { syncJobStatusFromTintWiz } from "@/services/tintwiz/sync";

export const dynamic = 'force-dynamic';

/**
 * Inbound webhook receiver for TintWiz events (job updates, completions, invoice updates).
 */
export async function POST(req: Request) {
  try {
    const payload = await req.json();
    console.log("[TINTWIZ WEBHOOK RECEIVED]", JSON.stringify(payload, null, 2));

    // Support flexible mapping for standard TintWiz formats
    // TintWiz webhooks typically send: { event: "job.updated", data: { id: 12345, status: "completed", ... } }
    const jobData = payload.data || payload;
    const jobId = jobData.id || jobData.job_id || jobData.tintwiz_job_id;

    if (!jobId) {
      return NextResponse.json(
        { error: "Missing TintWiz job ID in request payload" },
        { status: 400 }
      );
    }

    const syncResult = await syncJobStatusFromTintWiz(jobId.toString());

    if (!syncResult.success) {
      return NextResponse.json(
        { error: syncResult.error || "Failed to synchronize status" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Webhook processed and synced successfully",
      status: syncResult.status,
    });
  } catch (error: any) {
    console.error("[TINTWIZ WEBHOOK ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
