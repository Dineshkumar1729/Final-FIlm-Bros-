import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import twilio from "twilio";
import { parseMeta, parseWebForm, parseRingCentral, parseSMS, type ParsedLead } from "@/lib/parsers";
import { ingestLead } from "@/services/leads/ingestion";
import { logAction } from "@/lib/audit";
import type { LeadSource } from "@/types";

export const dynamic = 'force-dynamic';

const TEST_MODE = process.env.TEST_MODE === "true";

// Helper to verify HMAC-SHA256 signature for non-Twilio channels
function verifyHmacSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(rawBody);
  const expected = hmac.digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export async function POST(req: NextRequest) {
  const agentId = "lead-intake-api";
  
  try {
    const rawBody = await req.text();
    const headers = req.headers;
    const sourceHeader = headers.get("x-source");
    
    // Parse JSON payload
    let jsonPayload: Record<string, unknown> = {};
    try {
      jsonPayload = JSON.parse(rawBody);
    } catch {
      // In case Twilio SMS sends url-encoded form values
      if (sourceHeader === "sms" || req.headers.get("content-type")?.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams(rawBody);
        for (const [key, value] of params.entries()) {
          jsonPayload[key] = value;
        }
      } else {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
    }

    // Determine the source
    let source: ParsedLead["source"] | null = null;
    if (sourceHeader === "meta_dm") source = "meta_dm";
    else if (sourceHeader === "web_form") source = "web_form";
    else if (sourceHeader === "ringcentral") source = "ringcentral";
    else if (sourceHeader === "sms" || jsonPayload.MessageSid) source = "sms";
    else if (sourceHeader === "voice_agent") source = "voice_agent";

    if (!source) {
      return NextResponse.json({ error: "Missing or unrecognized x-source header" }, { status: 400 });
    }

    // Webhook Signature Security Validation
    if (!TEST_MODE) {
      const signature = headers.get("x-signature") || headers.get("X-Signature");
      const signatureSecret = process.env.CRON_SECRET || "";

      if (source === "sms") {
        const twilioSignature = headers.get("x-twilio-signature") || "";
        const url = process.env.AUTH_URL ? `${process.env.AUTH_URL}/api/leads/intake` : "";
        const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || "";
        
        // twilio.validateRequest expects form params as key-value pairs
        const isValid = twilio.validateRequest(twilioAuthToken, twilioSignature, url, jsonPayload);
        if (!isValid) {
          logAction({
            agentId,
            actionType: "webhook_auth_failed",
            actor: "agent",
            outcome: "Invalid Twilio Signature",
          });
          return NextResponse.json({ error: "Unauthorized: Invalid Twilio Signature" }, { status: 401 });
        }
      } else {
        const isValid = verifyHmacSignature(rawBody, signature, signatureSecret);
        if (!isValid) {
          logAction({
            agentId,
            actionType: "webhook_auth_failed",
            actor: "agent",
            outcome: "Invalid HMAC signature",
          });
          return NextResponse.json({ error: "Unauthorized: Invalid HMAC signature" }, { status: 401 });
        }
      }
    }

    // Run Parser to normalize data
    let parsed: ParsedLead;
    switch (source) {
      case "meta_dm":
        parsed = parseMeta(jsonPayload);
        break;
      case "web_form":
        parsed = parseWebForm(jsonPayload);
        break;
      case "ringcentral":
        parsed = parseRingCentral(jsonPayload);
        break;
      case "sms":
        parsed = parseSMS(jsonPayload);
        break;
      case "voice_agent":
        parsed = {
          source: "voice_agent",
          name: (jsonPayload.name as string) || undefined,
          phone: (jsonPayload.phone as string) || undefined,
          email: (jsonPayload.email as string) || undefined,
          address: (jsonPayload.address as string) || undefined,
          message: (jsonPayload.message as string) || "Voice intake summary",
          rawPayload: jsonPayload,
        };
        break;
      default:
        return NextResponse.json({ error: "Source parser not implemented" }, { status: 500 });
    }

    // Map source parsed format to db types
    let mappedSource: LeadSource = "manual";
    if (parsed.source === "web_form") mappedSource = "website_form";
    else if (parsed.source === "meta_dm") mappedSource = "facebook"; // Meta maps to facebook/instagram
    else if (parsed.source === "sms") mappedSource = "sms";
    else if (parsed.source === "ringcentral" || parsed.source === "voice_agent") mappedSource = "phone_call";

    // Split parsed name into first / last name
    const nameStr = parsed.name || "Inbound Lead";
    const nameParts = nameStr.trim().split(/\s+/);
    const firstName = nameParts[0] || "Inbound";
    const lastName = nameParts.slice(1).join(" ") || "Lead";

    // Delegate intake execution to lead ingestion service
    const result = await ingestLead({
      first_name: firstName,
      last_name: lastName,
      email: parsed.email,
      phone: parsed.phone,
      source: mappedSource,
      notes: parsed.message,
      raw_payload: parsed.rawPayload,
      // Campaign mapping if provided in raw payload
      source_campaign_id: (parsed.rawPayload.utm_campaign as string) || undefined,
    });

    const status = result.duplicate ? 200 : 201;
    return NextResponse.json({
      success: true,
      id: result.leadId,
      assignedTo: result.assignedTo,
      duplicate: result.duplicate,
    }, { status });

  } catch (error: any) {
    console.error("Lead intake route error:", error);
    logAction({
      agentId,
      actionType: "lead_intake_error",
      actor: "agent",
      outcome: "Failed to process lead intake webhook",
      errorMessage: error.message || String(error),
    });
    return NextResponse.json({ error: "Internal Server Error", details: error.message }, { status: 500 });
  }
}
