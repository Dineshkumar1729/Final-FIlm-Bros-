import React from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { detokenizePII } from "@/lib/tokenizer";
import CustomerTimeline from "@/components/timeline/CustomerTimeline";
import {
  User,
  Mail,
  Phone as PhoneIcon,
  Tag,
  TrendingUp,
  Award,
  Calendar,
  Clock,
  MapPin,
  Wrench,
  Sparkles,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Lead Details | Film Bros Command Center",
};

interface LeadDetailPageProps {
  params: {
    id: string;
  };
}

export default async function LeadDetailPage({ params }: LeadDetailPageProps) {
  const supabase = await createAdminClient();

  // 1. Fetch lead details with campaign join
  const { data: lead, error } = await supabase
    .from("leads")
    .select("*, campaigns(name)")
    .eq("id", params.id)
    .single();

  if (error || !lead) {
    return notFound();
  }

  // 2. Detokenize PII attributes on the server side
  const clientName = lead.name_token ? await detokenizePII(lead.name_token) : `${lead.first_name || ""} ${lead.last_name || ""}`.trim();
  const clientEmail = lead.email_token ? await detokenizePII(lead.email_token) : lead.email;
  const clientPhone = lead.phone_token ? await detokenizePII(lead.phone_token) : lead.phone;

  // 3. Resolve status indicator styling
  const statusStyles: Record<string, string> = {
    new: "bg-blue-950/60 text-blue-400 border-blue-900/50",
    contacted: "bg-purple-950/60 text-purple-400 border-purple-900/50",
    qualified: "bg-teal-950/60 text-teal-400 border-teal-900/50",
    appointment_set: "bg-pink-950/60 text-pink-400 border-pink-900/50",
    appointment_complete: "bg-green-950/60 text-green-400 border-green-900/50",
    quoted: "bg-amber-950/60 text-amber-400 border-amber-900/50",
    won: "bg-emerald-950/60 text-emerald-400 border-emerald-900/50",
    lost: "bg-red-950/60 text-red-400 border-red-900/50",
  };

  const currentStatusStyle = statusStyles[lead.status] || "bg-zinc-800 text-zinc-400 border-zinc-700";

  // 4. Resolve ICP Tier indicator styling
  const tierStyles: Record<string, { bg: string; text: string; icon: any }> = {
    hot: { bg: "bg-red-950/60", text: "text-red-400 border-red-900/50", icon: Sparkles },
    warm: { bg: "bg-amber-950/60", text: "text-amber-400 border-amber-900/50", icon: TrendingUp },
    cold: { bg: "bg-blue-950/60", text: "text-blue-400 border-blue-900/50", icon: Clock },
  };

  const currentTier = (lead.tier || "cold").toLowerCase();
  const tierConfig = tierStyles[currentTier] || tierStyles.cold;
  const TierIcon = tierConfig.icon;

  return (
    <div className="space-y-8 animate-fade-in p-6 max-w-7xl mx-auto">
      {/* Top Header Card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-indigo-950/60 border border-indigo-900/50 text-indigo-400">
              <User className="w-5 h-5" />
            </span>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {clientName || "Unknown Client"}
            </h2>
            <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${currentStatusStyle}`}>
              {lead.status.replace("_", " ").toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-zinc-500 font-mono">
            Lead UUID: {lead.id}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${tierConfig.bg} ${tierConfig.text} text-xs font-bold`}>
            <TierIcon className="w-3.5 h-3.5" />
            <span>{(lead.tier || "UNSCORED").toUpperCase()} ICP TIER</span>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Columns - Client Profile Details */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Profile Card */}
          <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-4">
            <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Profile Contact Info
            </h3>
            
            <div className="space-y-3.5 text-sm">
              <div className="flex items-center gap-3 text-zinc-300">
                <Mail className="w-4 h-4 text-zinc-500" />
                <span className="truncate">{clientEmail || "No Email Provided"}</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-300">
                <PhoneIcon className="w-4 h-4 text-zinc-500" />
                <span>{clientPhone || "No Phone Provided"}</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-300">
                <MapPin className="w-4 h-4 text-zinc-500" />
                <span>
                  {lead.zip_code || "Unknown ZIP"}
                  {lead.city ? `, ${lead.city}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-3 text-zinc-300">
                <Tag className="w-4 h-4 text-zinc-500" />
                <span>
                  Source: <strong className="text-indigo-400">{lead.source.replace("_", " ")}</strong>
                </span>
              </div>
              {lead.campaigns && (
                <div className="flex items-center gap-3 text-zinc-300">
                  <Award className="w-4 h-4 text-zinc-500" />
                  <span>
                    Campaign: <strong className="text-emerald-400">{(lead.campaigns as any).name}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Project Details */}
          <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-4">
            <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Project Parameters
            </h3>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-500">Service Type</span>
                <span className="text-zinc-200 font-semibold flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-indigo-400" />
                  {lead.film_type?.replace("_", " ").toUpperCase() || "NOT SPECIFIED"}
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-500">Vehicle Type</span>
                <span className="text-zinc-200">{lead.vehicle_type?.toUpperCase() || "N/A"}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-500">Vehicle Make/Model</span>
                <span className="text-zinc-200">
                  {lead.vehicle_year || ""} {lead.vehicle_make || ""} {lead.vehicle_model || ""}
                  {!lead.vehicle_make && "Not Specified"}
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-500">Urgency</span>
                <span className="text-zinc-200 capitalize">{lead.urgency?.replace("_", " ") || "No Rush"}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/60">
                <span className="text-zinc-500">Budget Range</span>
                <span className="text-zinc-200">
                  {lead.budget_min || lead.budget_max
                    ? `$${lead.budget_min || 0} - $${lead.budget_max || "Max"}`
                    : "Not Specified"}
                </span>
              </div>
            </div>
          </div>

          {/* AI Score Reason Card */}
          {lead.score !== undefined && (
            <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-3">
              <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                AI ICP Evaluation Score: <strong className="text-white text-md">{lead.score}/100</strong>
              </h3>
              {lead.score_reasoning ? (
                <div className="bg-zinc-950/45 p-3 rounded-xl border border-zinc-800/60 text-xs text-zinc-400 leading-relaxed">
                  <p className="font-semibold text-zinc-300 mb-1">Scoring Rationale:</p>
                  {lead.score_reasoning}
                </div>
              ) : (
                <p className="text-xs text-zinc-500 italic">No score reasoning logged.</p>
              )}
            </div>
          )}
        </div>

        {/* Right Columns - Interactive timeline */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md">
            <CustomerTimeline leadId={lead.id} />
          </div>
        </div>

      </div>
    </div>
  );
}
