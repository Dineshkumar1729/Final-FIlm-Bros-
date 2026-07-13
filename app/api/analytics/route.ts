import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET: Computes executive KPIs and daily trend charts by querying the database.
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

    // 2. Parse query parameters (days back)
    const { searchParams } = new URL(req.url);
    const days = parseInt(searchParams.get("days") || "30", 10);
    const filterDate = new Date();
    filterDate.setDate(filterDate.getDate() - days);
    const filterDateISO = filterDate.toISOString();

    // 3. Fetch operational data
    const { data: leads, error: leadsErr } = await supabase
      .from("leads")
      .select("status, source, tier, score, budget_min, budget_max, created_at")
      .gte("created_at", filterDateISO);

    if (leadsErr) throw leadsErr;

    const { data: appointments, error: apptsErr } = await supabase
      .from("appointments")
      .select("status, created_at")
      .gte("created_at", filterDateISO);

    if (apptsErr) throw apptsErr;

    const { data: jobs, error: jobsErr } = await supabase
      .from("tintwiz_jobs")
      .select("status, estimate_total, invoice_total, created_at")
      .gte("created_at", filterDateISO);

    if (jobsErr) throw jobsErr;

    const { data: campaigns, error: campaignsErr } = await supabase
      .from("campaigns")
      .select("name, budget, spend, leads_generated, appointments_booked, revenue_attributed");

    if (campaignsErr) throw campaignsErr;

    // 4. Aggregate Lead Metrics
    const totalLeads = leads?.length || 0;
    let hotCount = 0;
    let warmCount = 0;
    let coldCount = 0;
    let totalScore = 0;

    const sourceMap: Record<string, number> = {};
    leads?.forEach((lead) => {
      const tier = lead.tier?.toLowerCase();
      if (tier === "hot") hotCount++;
      else if (tier === "warm") warmCount++;
      else coldCount++;

      totalScore += lead.score || 0;

      const src = lead.source || "unknown";
      sourceMap[src] = (sourceMap[src] || 0) + 1;
    });

    const averageLeadScore = totalLeads > 0 ? Math.round(totalScore / totalLeads) : 0;
    const leadSources = Object.keys(sourceMap).map((key) => ({
      source: key,
      count: sourceMap[key],
      percentage: Math.round((sourceMap[key] / totalLeads) * 100) || 0,
    }));

    // 5. Aggregate Appointment Metrics
    const totalAppointments = appointments?.length || 0;
    let scheduledAppts = 0;
    let completedAppts = 0;
    let cancelledAppts = 0;

    appointments?.forEach((appt) => {
      if (appt.status === "completed") completedAppts++;
      else if (appt.status === "cancelled") cancelledAppts++;
      else scheduledAppts++;
    });

    // 6. Aggregate Revenue Metrics
    let pipelineRevenue = 0;
    let actualRevenue = 0;

    jobs?.forEach((job) => {
      pipelineRevenue += Number(job.estimate_total) || 0;
      if (job.status === "completed" || job.invoice_total > 0) {
        actualRevenue += Number(job.invoice_total) || 0;
      }
    });

    // Fallback logic for demo dashboard if TintWiz jobs are empty
    if (pipelineRevenue === 0) {
      leads?.forEach((lead) => {
        pipelineRevenue += Number(lead.budget_max) || Number(lead.budget_min) || 0;
        if (lead.status === "won") {
          actualRevenue += Number(lead.budget_max) || Number(lead.budget_min) || 0;
        }
      });
    }

    // 7. Compute Conversion Rates
    const conversionRate = totalLeads > 0 ? Math.round((totalAppointments / totalLeads) * 100) : 0;
    const closeRate = totalAppointments > 0 ? Math.round((completedAppts / totalAppointments) * 100) : 0;

    // 8. Build Daily History for Charts
    const dailyHistoryMap: Record<string, { leads: number; appointments: number; revenue: number }> = {};

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().split("T")[0];
      dailyHistoryMap[dateKey] = { leads: 0, appointments: 0, revenue: 0 };
    }

    leads?.forEach((lead) => {
      const dateKey = new Date(lead.created_at).toISOString().split("T")[0];
      if (dailyHistoryMap[dateKey]) {
        dailyHistoryMap[dateKey].leads++;
      }
    });

    appointments?.forEach((appt) => {
      const dateKey = new Date(appt.created_at).toISOString().split("T")[0];
      if (dailyHistoryMap[dateKey]) {
        dailyHistoryMap[dateKey].appointments++;
      }
    });

    jobs?.forEach((job) => {
      const dateKey = new Date(job.created_at).toISOString().split("T")[0];
      if (dailyHistoryMap[dateKey]) {
        if (job.status === "completed" || job.invoice_total > 0) {
          dailyHistoryMap[dateKey].revenue += Number(job.invoice_total) || 0;
        }
      }
    });

    const chartData = Object.keys(dailyHistoryMap).map((date) => ({
      date,
      leads: dailyHistoryMap[date].leads,
      appointments: dailyHistoryMap[date].appointments,
      revenue: dailyHistoryMap[date].revenue,
    }));

    return NextResponse.json({
      data: {
        kpis: {
          totalLeads,
          hotCount,
          warmCount,
          coldCount,
          averageLeadScore,
          totalAppointments,
          scheduledAppts,
          completedAppts,
          cancelledAppts,
          pipelineRevenue,
          actualRevenue,
          conversionRate,
          closeRate,
        },
        leadSources,
        campaigns: campaigns || [],
        chartData,
      },
    });
  } catch (error: any) {
    console.error("[ANALYTICS GET ERROR]", error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
