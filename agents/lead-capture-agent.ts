import { BaseAgent } from "../lib/agent-base";
import { createServerClient } from "../lib/supabase";
import { claudeComplete } from "../lib/claude";
import { tokenizePII, detokenizePII } from "../lib/tokenizer";
import { Lead } from "../types";
import { syncLeadToTintWiz } from "../services/tintwiz/sync";
import { triggerNotification } from "../services/notifications/coordinator";


export class LeadCaptureAgent extends BaseAgent {
  id = "lead-capture-agent";

  /**
   * Helper to scrub and tokenize inline PII (phones, emails) inside text blocks.
   * Ensures no raw PII is passed to Claude.
   */
  private async scrubTextPII(text: string): Promise<string> {
    if (!text) return "";
    let scrubbed = text;

    // 1. Email Regex
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = text.match(emailRegex) || [];
    for (const email of emails) {
      const token = await tokenizePII(email, "email");
      scrubbed = scrubbed.replace(email, `[EMAIL_TOKEN:${token}]`);
    }

    // 2. Phone Regex (matches typical NA/Canadian formats)
    const phoneRegex = /(?:\+?1[-. ]?)?\(?[2-9]\d{2}\)?[-. ]?\d{3}[-. ]?\d{4}/g;
    const phones = text.match(phoneRegex) || [];
    for (const phone of phones) {
      const token = await tokenizePII(phone, "phone");
      scrubbed = scrubbed.replace(phone, `[PHONE_TOKEN:${token}]`);
    }

    return scrubbed;
  }

  async run(): Promise<void> {
    const supabase = createServerClient();
    
    // Fetch all pending, unscored leads (where score is null)
    const { data: leads, error } = await supabase
      .from("leads")
      .select("*")
      .is("score", null);

    if (error) {
      throw new Error(`Failed to fetch unscored leads: ${error.message}`);
    }

    if (!leads || leads.length === 0) {
      await this.logAction("run_cycle_skipped", null, null, null, "No unscored leads found");
      return;
    }

    for (const lead of leads) {
      try {
        await this.processLead(lead as Lead);
      } catch (err: any) {
        console.error(`Error processing lead ${lead.id}:`, err);
        await this.logAction(
          "lead_processing_failed",
          lead.id,
          "leads",
          null,
          "Failed to process lead",
          err.message || String(err)
        );
        
        // Mark lead with fallback error values so it does not get stuck in a processing loop
        await supabase
          .from("leads")
          .update({
            score: 0,
            tier: "cold",
            score_reasoning: err.message || String(err),
            scored_at: new Date().toISOString(),
          })
          .eq("id", lead.id);
      }
    }
  }

  private async processLead(lead: Lead): Promise<void> {
    const supabase = createServerClient();
    
    // 1. Whitelist Check
    let isWhitelisted = false;
    let whitelistReason = "";

    const tokensToCheck = [lead.phone_token, lead.email_token, lead.name_token].filter(Boolean) as string[];
    
    if (tokensToCheck.length > 0) {
      const { data: whitelistMatches, error: whitelistError } = await supabase
        .from("whitelist")
        .select("*")
        .in("identifier", tokensToCheck);

      if (whitelistError) {
        console.error("Whitelist query error:", whitelistError);
      }

      if (whitelistMatches && whitelistMatches.length > 0) {
        isWhitelisted = true;
        whitelistReason = whitelistMatches[0].reason || "Whitelisted contact";
      }
    }

    if (isWhitelisted) {
      const scoredAt = new Date().toISOString();
      
      // Auto-approve whitelisted lead
      const { error: approveError } = await supabase
        .from("leads")
        .update({
          status: "approved",
          score: 100,
          tier: "hot",
          score_reasoning: `Auto-approved: ${whitelistReason}`,
          scored_at: scoredAt,
        })
        .eq("id", lead.id);

      if (approveError) throw approveError;

      // Log Lead Score History
      await supabase
        .from("lead_scores")
        .insert({
          lead_id: lead.id,
          score: 100,
          tier: "hot",
          reasoning: `Auto-approved: ${whitelistReason}`,
          recommended_action: "Proceed to scheduling / VIP outreach",
          scored_by: "manual",
          inputs: { whitelistMatches: true },
        });

      // Add to timeline events
      await supabase
        .from("timeline_events")
        .insert({
          lead_id: lead.id,
          event_type: "lead_scored",
          title: "Lead Whitelisted & Approved",
          description: `Score: 100 (HOT). Reason: ${whitelistReason}`,
          actor_type: "system",
          metadata: { score: 100, tier: "hot", whitelistReason },
        });

      await this.logAction(
        "lead_auto_approved",
        lead.id,
        "leads",
        null,
        `Lead automatically approved via whitelist: ${whitelistReason}`
      );
      
      // Trigger CRM push
      await this.pushToCRM(lead.id);
      return;
    }

    // 2. Score Lead using Claude
    // Scrub message and notes text of PII before sending
    const scrubbedMessage = await this.scrubTextPII(lead.notes || lead.raw_payload?.message as string || "");
    
    const systemPrompt = `You are the lead qualification agent for Film Bros, a premium window film installation company in Ontario, Canada.
Your job is to analyze the lead payload and calculate a numerical ICP score between 0 and 100.

Scoring Guidelines:
- HOT (75-100): Commercial building inquiry, large square footage (>1000 sq ft), multi-vehicle fleet tinting, premium high-value vehicles (Tesla, Porsche, BMW, Mercedes), high urgency ("need ASAP", "opening next week", "emergency"), or local GTA locations (Toronto, Mississauga, Brampton, Vaughan, Burlington, Oakville, Richmond Hill).
- WARM (40-74): Residential multi-car inquiries, standard vehicles (Honda Civic, Toyota RAV4, Ford F-150), moderate urgency, nearby municipality, standard quote request.
- COLD (0-39): Single residential car tint, out-of-area requests (outside Ontario/GTA), DIY inquiries, extremely small projects, low budget (<$200).

You MUST respond strictly in the following JSON format:
{
  "score": 85,
  "reasoning": "Clear detailed reason referencing specific signals (GTA, vehicle, urgency, scope)",
  "top_signals": ["GTA location", "premium vehicle", "high urgency"],
  "recommended_action": "Schedule immediate site visit / call back within 1 hour"
}`;

    const prompt = `LEAD DETAILS:
Source: ${lead.source}
Vehicle: ${lead.vehicle_year || "Unknown Year"} ${lead.vehicle_make || "Unknown Make"} ${lead.vehicle_model || "Unknown Model"} (${lead.vehicle_type || "Unknown Type"})
Film Type: ${lead.film_type || "Unknown"}
Commercial: ${lead.is_commercial ? "Yes" : "No"}
Zip Code: ${lead.zip_code || "Unknown"}
City/Province: ${lead.city || "Unknown"}, ${lead.province || "Unknown"}
Urgency: ${lead.urgency || "No timeline provided"}
Budget: $${lead.budget_min || 0} - $${lead.budget_max || 0}
Inquiry Message: "${scrubbedMessage}"
Received at: ${lead.created_at}`;

    const responseText = await claudeComplete(prompt, systemPrompt, {
      agentId: this.id,
      temperature: 0.1,
    });

    let result;
    try {
      result = JSON.parse(responseText.trim());
    } catch {
      // Fallback in case response is wrapped in markdown code blocks
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error(`Invalid JSON returned from Claude: ${responseText}`);
      }
    }

    // Ensure values are sanitised
    const score = Math.max(0, Math.min(100, Number(result.score) || 50));
    const reasoning = result.reasoning || "Failed to parse qualification details";
    const recommendedAction = result.recommended_action || "Standard follow-up sequence";
    
    // Determine tier
    let tier: "hot" | "warm" | "cold" = "warm";
    if (score >= 75) tier = "hot";
    else if (score < 40) tier = "cold";

    const scoredAt = new Date().toISOString();

    // Update leads table
    const { error: updateError } = await supabase
      .from("leads")
      .update({
        score,
        tier,
        score_reasoning: reasoning,
        scored_at: scoredAt,
      })
      .eq("id", lead.id);

    if (updateError) throw updateError;

    // Log detailed Lead Score History
    await supabase
      .from("lead_scores")
      .insert({
        lead_id: lead.id,
        score,
        tier,
        reasoning,
        recommended_action: recommendedAction,
        scored_by: "claude",
        inputs: {
          vehicle_type: lead.vehicle_type,
          vehicle_year: lead.vehicle_year,
          vehicle_make: lead.vehicle_make,
          vehicle_model: lead.vehicle_model,
          film_type: lead.film_type,
          zip_code: lead.zip_code,
          urgency: lead.urgency,
          is_commercial: lead.is_commercial,
          budget_min: lead.budget_min,
          budget_max: lead.budget_max,
        },
      });

    // Add Timeline Event
    await supabase
      .from("timeline_events")
      .insert({
        lead_id: lead.id,
        event_type: "lead_scored",
        title: "Lead Scored by AI",
        description: `Score: ${score} (${tier.toUpperCase()}). Rationale: ${reasoning}`,
        actor_type: "ai",
        metadata: {
          score,
          tier,
          reasoning,
          recommended_action: recommendedAction,
        },
      });

    await this.logAction(
      "lead_scored",
      lead.id,
      "leads",
      null,
      `Scored lead as ${tier.toUpperCase()} (${score}/100) with recommended action: ${recommendedAction}`
    );

    // If Hot lead, push to CRM automatically and notify rep
    if (tier === "hot") {
      await this.pushToCRM(lead.id);

      if (lead.assigned_to) {
        const nameToken = lead.name_token || "";
        const rawClientName = nameToken ? await detokenizePII(nameToken) : "Valued Client";

        await triggerNotification({
          userId: lead.assigned_to,
          leadId: lead.id,
          channel: "in_app",
          templateKey: "lead_scored_hot_in_app",
          variables: {
            client_name: rawClientName || "Valued Client",
            score,
            film_type: lead.film_type || "unspecified",
          },
        });

        await triggerNotification({
          userId: lead.assigned_to,
          leadId: lead.id,
          channel: "sms",
          templateKey: "lead_scored_hot_sms",
          variables: {
            client_name: rawClientName || "Valued Client",
            score,
            urgency: lead.urgency || "unspecified",
            recommended_action: recommendedAction,
          },
        });
      }
    }
  }

  /**
   * Push to CRM helper.
   * Posts payload to TintWiz Zapier webhook.
   */
  private async pushToCRM(leadId: string): Promise<void> {
    try {
      const result = await syncLeadToTintWiz(leadId);
      if (!result.success) {
        throw new Error(result.error || "TintWiz sync failed");
      }
    } catch (err: any) {
      console.error("CRM push failed:", err);
      const supabase = createServerClient();
      await this.logAction(
        "crm_push_failed",
        leadId,
        "leads",
        null,
        "Failed to push lead details to TintWiz CRM",
        err.message || String(err)
      );
    }
  }
}
