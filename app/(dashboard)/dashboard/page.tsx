"use client";

import { cn } from "@/lib/utils";
import { formatCurrency, formatPercent } from "@/lib/utils";
import {
  Users,
  Flame,
  Calendar,
  Phone,
  DollarSign,
  TrendingUp,
  Mic,
  ClipboardCheck,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  Radio,
} from "lucide-react";

// ── Mock data (replaced by real Supabase data in Sprint 11) ──
const KPI_DATA = [
  {
    id: "leads_today",
    label: "Leads Today",
    value: "24",
    delta: "+18%",
    deltaUp: true,
    icon: Users,
    color: "brand",
    description: "vs yesterday",
  },
  {
    id: "hot_leads",
    label: "Hot Leads",
    value: "7",
    delta: "+3",
    deltaUp: true,
    icon: Flame,
    color: "hot",
    description: "score ≥ 75",
  },
  {
    id: "appointments",
    label: "Appointments Today",
    value: "5",
    delta: "−1",
    deltaUp: false,
    icon: Calendar,
    color: "brand",
    description: "2 confirmed",
  },
  {
    id: "call_queue",
    label: "Call Queue",
    value: "3",
    delta: "Live",
    deltaUp: true,
    icon: Phone,
    color: "success",
    description: "AI handling",
  },
  {
    id: "revenue",
    label: "Revenue (MTD)",
    value: formatCurrency(28400),
    delta: "+22%",
    deltaUp: true,
    icon: DollarSign,
    color: "success",
    description: "vs last month",
  },
  {
    id: "conversion",
    label: "Conversion Rate",
    value: formatPercent(38.5),
    delta: "+4.2%",
    deltaUp: true,
    icon: TrendingUp,
    color: "brand",
    description: "lead → appt",
  },
  {
    id: "ai_actions",
    label: "AI Actions Today",
    value: "142",
    delta: "Autonomous",
    deltaUp: true,
    icon: Zap,
    color: "brand",
    description: "messages + calls",
  },
  {
    id: "approvals",
    label: "Pending Approvals",
    value: "3",
    delta: "Needs review",
    deltaUp: false,
    icon: ClipboardCheck,
    color: "hot",
    description: "awaiting you",
  },
];

const COLOR_MAP: Record<string, { text: string; bg: string; border: string; icon: string }> = {
  brand: {
    text: "text-[oklch(0.72_0.18_264)]",
    bg: "bg-[oklch(0.55_0.22_264_/_0.08)]",
    border: "border-[oklch(0.55_0.22_264_/_0.20)]",
    icon: "text-[oklch(0.65_0.20_264)]",
  },
  hot: {
    text: "text-[--hot]",
    bg: "bg-[--hot-dim]",
    border: "border-[oklch(0.65_0.25_27_/_0.25)]",
    icon: "text-[--hot]",
  },
  success: {
    text: "text-[oklch(0.72_0.20_145)]",
    bg: "bg-[oklch(0.72_0.20_145_/_0.08)]",
    border: "border-[oklch(0.72_0.20_145_/_0.20)]",
    icon: "text-[oklch(0.72_0.20_145)]",
  },
};

const RECENT_ACTIVITY = [
  { id: "1", type: "lead",        text: "New Facebook lead: Mike Chen — BMW M3 ceramic tint",          time: "2m ago", tier: "hot" },
  { id: "2", type: "call",        text: "Voice AI qualified Sarah T. — booked for Thursday 2 PM",       time: "8m ago", tier: "warm" },
  { id: "3", type: "approval",    text: "SMS draft pending review: reactivation for 14 cold leads",     time: "15m ago", tier: null },
  { id: "4", type: "appointment", text: "Appointment confirmed: John D. — 10 AM ceramic window tint",  time: "32m ago", tier: "warm" },
  { id: "5", type: "lead",        text: "Instagram DM lead: Priya M. — PPF full front inquiry",         time: "1h ago", tier: "hot" },
  { id: "6", type: "tintwiz",     text: "TintWiz job #TW-4821 marked complete — $1,200 invoiced",       time: "2h ago", tier: null },
];

const AGENT_STATUS = [
  { name: "Lead Capture Agent",    status: "online",  actions: 48,  label: "Processing" },
  { name: "Voice AI Agent",        status: "online",  actions: 3,   label: "On Call" },
  { name: "Scoring Engine",        status: "online",  actions: 24,  label: "Active" },
  { name: "SDR Follow-up Agent",   status: "idle",    actions: 0,   label: "Idle" },
  { name: "TintWiz Sync",          status: "online",  actions: 12,  label: "Syncing" },
  { name: "Notification Agent",    status: "online",  actions: 31,  label: "Active" },
];

export default function DashboardPage() {
  return (
    <div className="space-y-8 animate-fade-in">

      {/* ── Section: KPI Grid ──────────────────────────────── */}
      <section>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {KPI_DATA.map((kpi, i) => {
            const Icon = kpi.icon;
            const colors = COLOR_MAP[kpi.color] ?? COLOR_MAP.brand;

            return (
              <div
                key={kpi.id}
                className={cn(
                  "glass-card p-4 flex flex-col gap-3 cursor-default",
                  "hover:bg-white/[0.05] transition-colors duration-200",
                  `animation-delay-${Math.min(i * 100, 500)}`,
                )}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                      colors.bg,
                      colors.border,
                      "border",
                    )}
                  >
                    <Icon className={cn("w-4 h-4", colors.icon)} />
                  </div>

                  <span
                    className={cn(
                      "flex items-center gap-0.5 text-[10px] font-bold rounded-full px-2 py-0.5",
                      kpi.deltaUp
                        ? "bg-[oklch(0.72_0.20_145_/_0.12)] text-[oklch(0.72_0.20_145)]"
                        : "bg-[--hot-dim] text-[--hot]",
                    )}
                  >
                    {kpi.deltaUp ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {kpi.delta}
                  </span>
                </div>

                {/* Value */}
                <div>
                  <p className="text-2xl font-black text-white leading-none tracking-tight">
                    {kpi.value}
                  </p>
                  <p className="text-xs font-semibold text-white/80 mt-1">
                    {kpi.label}
                  </p>
                  <p className="text-[10px] text-[--muted-foreground] mt-0.5">
                    {kpi.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Main body: Activity + Agent Status ────────────── */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Recent Activity Feed */}
        <div className="xl:col-span-2 glass-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[--border]">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[--brand]" />
              <h3 className="text-sm font-bold text-white">Live Activity Feed</h3>
              <span className="status-dot online w-2 h-2" />
            </div>
            <span className="text-[10px] text-[--muted-foreground]">
              Real-time updates
            </span>
          </div>

          <div className="divide-y divide-[--border]">
            {RECENT_ACTIVITY.map((event) => (
              <div
                key={event.id}
                className="px-5 py-3.5 flex items-start gap-3 hover:bg-white/[0.03] transition-colors"
              >
                <div className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                  style={{
                    background: event.tier === "hot"
                      ? "var(--hot)"
                      : event.tier === "warm"
                      ? "var(--warm)"
                      : "oklch(0.55 0 0)",
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white/85 leading-snug">{event.text}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-[--muted-foreground]">{event.time}</span>
                    {event.tier && (
                      <span className={`badge-${event.tier} text-[9px] py-0 px-1.5`}>
                        {event.tier}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Agent Status Panel */}
        <div className="glass-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[--border]">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[--brand]" />
              <h3 className="text-sm font-bold text-white">AI Agents</h3>
            </div>
            <span className="text-[10px] text-[oklch(0.72_0.20_145)] font-bold">
              5 / 6 Active
            </span>
          </div>

          <div className="divide-y divide-[--border]">
            {AGENT_STATUS.map((agent) => (
              <div
                key={agent.name}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={cn("status-dot", agent.status)} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {agent.name}
                    </p>
                    <p className="text-[10px] text-[--muted-foreground]">
                      {agent.actions > 0 ? `${agent.actions} actions today` : "No recent activity"}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0",
                    agent.status === "online"
                      ? "bg-[oklch(0.72_0.20_145_/_0.12)] text-[oklch(0.72_0.20_145)]"
                      : "bg-[--surface-3] text-[--muted-foreground]",
                  )}
                >
                  {agent.label}
                </span>
              </div>
            ))}
          </div>

          {/* Voice AI status card */}
          <div className="mx-4 mb-4 mt-2 rounded-xl p-3.5 border border-[oklch(0.55_0.22_264_/_0.2)]"
            style={{ background: "oklch(0.55 0.22 264 / 0.07)" }}
          >
            <div className="flex items-center gap-2 mb-2">
              <Mic className="w-3.5 h-3.5 text-[--brand]" />
              <span className="text-xs font-bold text-white">Voice AI — Live</span>
              <span className="status-dot online w-2 h-2 ml-auto" />
            </div>
            <p className="text-[10px] text-[--muted-foreground] leading-relaxed">
              Currently handling 1 inbound call. 3 calls in queue. Average handle time: 4m 20s.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
