import { BaseAgent } from "@/lib/agent-base";
import { createServerClient } from "@/lib/supabase";
import { claudeComplete } from "@/lib/claude";
import { getAvailableSlots } from "@/lib/calendar";

export interface ChatMessageResult {
  route: "lead_agent" | "appointment_agent" | "crm_agent" | "analytics_agent" | "general";
  thoughts: string[];
  actions: string[];
  response: string;
}

export class OrchestratorAgent extends BaseAgent {
  id = "orchestrator-agent";

  // Abstract base execution method
  async run(): Promise<void> {
    await this.heartbeat("active", null, { initialized: true });
  }

  /**
   * Main conversational interface routing messages across agent graph nodes.
   */
  public async processChatMessage(
    message: string,
    context?: Record<string, any>
  ): Promise<ChatMessageResult> {
    const supabase = createServerClient();
    const systemPrompt = `
You are the Orchestrator for the Film Bros Command Center.
Your job is to read the user's message, classify their intent, and route the message to the correct specialist sub-agent.

Choose one of these specialized routes:
1. "lead_agent": Intent is about qualification, score reasoning, lead info, rep assignments, or lead lists.
2. "appointment_agent": Intent is about calendar schedules, booking consultations, cancellation, reschedule, or free/busy checks.
3. "crm_agent": Intent is about TintWiz contact/job creation, sync queues, or updating job details.
4. "analytics_agent": Intent is about business analytics, KPI summaries, campaign ROI, close rates, or revenue statistics.
5. "general": Standard conversational greetings, help listings, or generic coding/QA queries.

Respond ONLY with a JSON object in this format (no markdown blocks, no wrappers):
{
  "route": "lead_agent" | "appointment_agent" | "crm_agent" | "analytics_agent" | "general",
  "thoughts": [
    "Step-by-step thinking explaining why this route was chosen.",
    "Details of what details are required to satisfy the user's intent."
  ],
  "actions": [
    "Log names of actions we need to take (e.g. 'querying calendar', 'refreshing stats')."
  ]
}
    `;

    try {
      // 1. Call Claude to classify route intent
      const classificationText = await claudeComplete(
        `User Message: "${message}"`,
        systemPrompt,
        { agentId: this.id }
      );

      let parsedClassification: {
        route: "lead_agent" | "appointment_agent" | "crm_agent" | "analytics_agent" | "general";
        thoughts: string[];
        actions: string[];
      };

      try {
        parsedClassification = JSON.parse(classificationText.trim());
      } catch {
        const jsonMatch = classificationText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedClassification = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("Could not parse agent route selection from Claude output.");
        }
      }

      const { route, thoughts, actions } = parsedClassification;
      let responseText = "";

      // 2. Node Execution based on classification
      if (route === "analytics_agent") {
        actions.push("querying analytics summary");
        
        // Query leads, appointments and jobs count directly
        const { count: leadsCount } = await supabase.from("leads").select("*", { count: "exact", head: true });
        const { count: apptsCount } = await supabase.from("appointments").select("*", { count: "exact", head: true });
        const { data: jobs } = await supabase.from("tintwiz_jobs").select("invoice_total, status");
        
        let revenue = 0;
        jobs?.forEach((j) => {
          if (j.status === "completed" || j.invoice_total > 0) {
            revenue += Number(j.invoice_total) || 0;
          }
        });

        const analyticsSummaryPrompt = `
We are the Analytics Specialist Agent. Based on the following metrics summary, draft a clear and professional executive summary report for the user.
Metrics:
- Total Leads Captured: ${leadsCount || 0}
- Total Appointments Booked: ${apptsCount || 0}
- Converted Job Revenue: $${revenue.toFixed(2)}
User inquiry: "${message}"
        `;

        responseText = await claudeComplete(
          "Draft analytics summary report.",
          analyticsSummaryPrompt,
          { agentId: "analytics-agent" }
        );
      } else if (route === "appointment_agent") {
        actions.push("querying calendar availability slots");
        
        // Fetch real calendar availability
        const slots = await getAvailableSlots(3);
        const formattedSlots = slots.map((s) => `- ${s.formatted} (ISO: ${s.time})`).join("\n");

        const appointmentAgentPrompt = `
We are the Appointment Specialist Agent. 
The user is asking about bookings or availability. Here are the 3 earliest open consultation slots:
${formattedSlots}
Draft a friendly response presenting these options or answering their booking query.
User inquiry: "${message}"
        `;

        responseText = await claudeComplete(
          "Draft booking availability options response.",
          appointmentAgentPrompt,
          { agentId: "appointment-agent" }
        );
      } else if (route === "crm_agent") {
        actions.push("checking TintWiz synchronization statuses");
        
        const { data: recentJobs } = await supabase
          .from("tintwiz_jobs")
          .select("tintwiz_job_id, status, sync_status")
          .order("updated_at", { ascending: false })
          .limit(3);

        const jobsList = (recentJobs || [])
          .map((j) => `- Job ID: ${j.tintwiz_job_id} | Status: ${j.status} | Sync: ${j.sync_status}`)
          .join("\n");

        const crmAgentPrompt = `
We are the CRM Specialist Agent. 
Here are the most recent TintWiz synchronization logs:
${jobsList || "No sync logs found."}
Draft a response to the user's CRM query based on this status.
User inquiry: "${message}"
        `;

        responseText = await claudeComplete(
          "Draft CRM sync status response.",
          crmAgentPrompt,
          { agentId: "crm-agent" }
        );
      } else if (route === "lead_agent") {
        actions.push("scanning leads pipeline metrics");
        
        const { data: recentLeads } = await supabase
          .from("leads")
          .select("id, status, score, tier, created_at")
          .order("created_at", { ascending: false })
          .limit(3);

        const leadsList = (recentLeads || [])
          .map((l) => `- Lead ID: ${l.id} | Status: ${l.status} | AI Score: ${l.score} (${l.tier})`)
          .join("\n");

        const leadAgentPrompt = `
We are the Lead Specialist Agent.
Here are the most recent leads added to the pipeline:
${leadsList || "No leads found."}
Draft a response detailing lead details or answer their lead qualification query.
User inquiry: "${message}"
        `;

        responseText = await claudeComplete(
          "Draft lead pipeline response.",
          leadAgentPrompt,
          { agentId: "lead-agent" }
        );
      } else {
        // General Route
        actions.push("compiling generic conversational response");
        const generalAgentPrompt = `
You are the General Assistant Agent. Greet the user, answer their general conversational inquiry, or offer help on navigating the Command Center (which supports Leads scoring, Google Calendar bookings, TintWiz syncs, and Analytics metrics dashboards).
User inquiry: "${message}"
        `;

        responseText = await claudeComplete(
          "Answer general conversational request.",
          generalAgentPrompt,
          { agentId: "general-agent" }
        );
      }

      await this.logAction(
        `route_${route}`,
        null,
        null,
        null,
        `Routed chat message to ${route}. Response: "${responseText.substring(0, 50)}..."`
      );

      return {
        route,
        thoughts,
        actions,
        response: responseText,
      };
    } catch (error: any) {
      console.error("[ORCHESTRATOR ERROR]", error);
      await this.logAction(
        "orchestrator_error",
        null,
        null,
        null,
        "Failed to route conversation message",
        error.message || String(error)
      );

      return {
        route: "general",
        thoughts: ["Encountered an exception inside the multi-agent routing graph."],
        actions: ["falling back to general responder"],
        response: `I'm sorry, I encountered an error while routing your request: ${error.message || String(error)}`,
      };
    }
  }
}
