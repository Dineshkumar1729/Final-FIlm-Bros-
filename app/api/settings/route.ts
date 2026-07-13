import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET: Verifies auth session and checks environment credentials configuration states.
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

    // 2. Scan environment variables configurations
    const testMode = process.env.TEST_MODE === "true";
    
    const hasTwilio = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
    const hasResend = !!process.env.RESEND_API_KEY;
    const hasTintWiz = !!process.env.TINTWIZ_API_KEY;
    const hasElevenLabs = !!process.env.ELEVENLABS_API_KEY;
    const hasGoogle = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);

    return NextResponse.json({
      test_mode: testMode,
      keys: {
        supabase: true, // always set if server runs
        twilio: hasTwilio,
        resend: hasResend,
        tintwiz: hasTintWiz,
        elevenlabs: hasElevenLabs,
        google_calendar: hasGoogle,
      },
    });
  } catch (error: any) {
    console.error("[SETTINGS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
