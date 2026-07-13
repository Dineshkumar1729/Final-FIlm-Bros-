"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  Plus,
  X,
  TrendingUp,
  CreditCard,
  DollarSign,
  Award,
  Layers,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TYPE_STYLING = {
  sms: "bg-indigo-950/40 text-indigo-400 border-indigo-900/50",
  email: "bg-blue-950/40 text-blue-400 border-blue-900/50",
  facebook: "bg-cyan-950/40 text-cyan-400 border-cyan-900/50",
  instagram: "bg-pink-950/40 text-pink-400 border-pink-900/50",
  mixed: "bg-zinc-900/40 text-zinc-400 border-zinc-800",
};

const STATUS_STYLING = {
  draft: "border-zinc-850 text-zinc-500 bg-zinc-900/40",
  active: "border-indigo-900/50 text-indigo-400 bg-indigo-950/40 animate-pulse",
  paused: "border-amber-900/50 text-amber-400 bg-amber-950/40",
  completed: "border-emerald-900/50 text-emerald-400 bg-emerald-950/40",
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form fields
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("facebook");
  const [newBudget, setNewBudget] = useState("");
  const [newSpend, setNewSpend] = useState("");
  const [newStatus, setNewStatus] = useState("draft");

  const fetchCampaigns = async () => {
    try {
      const res = await fetch("/api/campaigns");
      if (res.ok) {
        const json = await res.json();
        setCampaigns(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newType) return;

    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          type: newType,
          budget: Number(newBudget) || 0,
          spend: Number(newSpend) || 0,
          status: newStatus,
        }),
      });

      if (res.ok) {
        setShowAddModal(false);
        setNewName("");
        setNewType("facebook");
        setNewBudget("");
        setNewSpend("");
        setNewStatus("draft");
        fetchCampaigns();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Summarize metrics
  const activeCount = campaigns.filter((c) => c.status === "active").length;
  const totalBudget = campaigns.reduce((sum, c) => sum + c.budget, 0);
  const totalSpend = campaigns.reduce((sum, c) => sum + c.spend, 0);
  const totalRevenue = campaigns.reduce((sum, c) => sum + c.revenue_attributed, 0);
  const overallRoi = totalSpend > 0 ? ((totalRevenue - totalSpend) / totalSpend) * 100 : 0;

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      {/* Top Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-400" />
            Marketing Campaigns & ROI Tracking
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Map advertising channels and audit how client budgets convert to closed job revenues.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-950 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Campaign
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {/* Active count */}
        <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-1.5">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-indigo-400" />
            Active Campaigns
          </span>
          <span className="text-lg font-extrabold text-white block">
            {activeCount} / {campaigns.length}
          </span>
        </div>

        {/* Total Spend */}
        <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-1.5">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-1">
            <CreditCard className="w-3.5 h-3.5 text-zinc-500" />
            Total Ad Spend
          </span>
          <span className="text-lg font-extrabold text-white block">
            ${totalSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        {/* Attributed Revenue */}
        <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-1.5">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-zinc-500" />
            Attributed Revenue
          </span>
          <span className="text-lg font-extrabold text-white block">
            ${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        {/* Overall ROI */}
        <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-1.5">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-zinc-500" />
            Return-on-Investment (ROI)
          </span>
          <span className={cn("text-lg font-extrabold block", overallRoi >= 0 ? "text-emerald-400" : "text-rose-400")}>
            {overallRoi >= 0 ? "+" : ""}{overallRoi.toFixed(0)}%
          </span>
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        /* CAMPAIGNS LIST CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.length === 0 ? (
            <div className="md:col-span-2 p-16 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
              <Target className="w-8 h-8 text-zinc-700" />
              <span>No campaign records sync tracking yet</span>
            </div>
          ) : (
            campaigns.map((c) => {
              const typeBadge = TYPE_STYLING[c.type as keyof typeof TYPE_STYLING] || TYPE_STYLING.mixed;
              const statusBadge = STATUS_STYLING[c.status as keyof typeof STATUS_STYLING] || STATUS_STYLING.draft;
              
              // Local ROI styling
              const roi = c.roi;
              const isPositive = roi >= 0;
              const roiColor = isPositive ? "text-emerald-400 border-emerald-900/50 bg-emerald-950/40" : "text-rose-400 border-rose-900/50 bg-rose-950/40";

              return (
                <div
                  key={c.id}
                  className="p-5 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="text-sm font-bold text-white block">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded border uppercase tracking-wider", typeBadge)}>
                            {c.type}
                          </span>
                          <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded border uppercase tracking-wider", statusBadge)}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                      <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded border uppercase tracking-wider shrink-0", roiColor)}>
                        {isPositive ? "+" : ""}{roi.toFixed(0)}% ROI
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 text-[10px] text-zinc-400 font-medium">
                      <div className="space-y-0.5">
                        <span className="text-zinc-550 block">Spend</span>
                        <span className="font-bold text-white">${c.spend}</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-zinc-550 block">Revenue</span>
                        <span className="font-bold text-emerald-400">${c.revenue_attributed}</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-zinc-550 block">Budget</span>
                        <span className="font-bold text-zinc-350">${c.budget}</span>
                      </div>
                    </div>

                    {/* Spend vs Revenue progress bar */}
                    {c.spend > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[8px] text-zinc-500 font-mono">
                          <span>Spend: ${c.spend}</span>
                          <span>Attribution: ${c.revenue_attributed}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden flex">
                          <div className="bg-indigo-500 h-full" style={{ width: `${Math.min(100, (c.spend / Math.max(1, c.revenue_attributed)) * 100)}%` }} />
                          <div className="bg-emerald-500 h-full flex-1" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-900/80 text-[10px] text-zinc-400 font-medium">
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Leads: {c.leads_generated || 0}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Bookings: {c.appointments_booked || 0}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── MODAL: ADD CAMPAIGN ── */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl w-full max-w-sm space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-sm font-bold text-white">Create Ad Campaign</h3>
                <button onClick={() => setShowAddModal(false)} className="text-zinc-500 hover:text-white transition">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {/* Campaign Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Campaign Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="GTA Summer Ceramic Tint Promotion"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    required
                  />
                </div>

                {/* Channel Type */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Channel Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                  >
                    <option value="facebook">Facebook Ads</option>
                    <option value="instagram">Instagram Ads</option>
                    <option value="sms">SMS Marketing</option>
                    <option value="email">Email Blast</option>
                    <option value="mixed">Mixed Campaign</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Budget */}
                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-zinc-400">Campaign Budget ($)</label>
                    <input
                      type="number"
                      value={newBudget}
                      onChange={(e) => setNewBudget(e.target.value)}
                      placeholder="1500"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    />
                  </div>

                  {/* Spend */}
                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-zinc-400">Ad Spend To Date ($)</label>
                    <input
                      type="number"
                      value={newSpend}
                      onChange={(e) => setNewSpend(e.target.value)}
                      placeholder="750"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Status */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition"
                >
                  Add Campaign
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
