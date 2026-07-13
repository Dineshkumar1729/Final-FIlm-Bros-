"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Kanban,
  List,
  Search,
  Flame,
  Thermometer,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TIER_BADGES = {
  hot: { label: "Hot", bg: "bg-rose-950/45 text-rose-400 border-rose-900/50", icon: Flame },
  warm: { label: "Warm", bg: "bg-orange-950/45 text-orange-400 border-orange-900/50", icon: Thermometer },
  cold: { label: "Cold", bg: "bg-blue-950/45 text-blue-400 border-blue-900/50", icon: Thermometer },
};

const URGENCY_BADGES = {
  asap: { label: "ASAP", color: "text-rose-400 border-rose-900/50 bg-rose-950/30" },
  within_week: { label: "1 Week", color: "text-orange-400 border-orange-900/50 bg-orange-950/30" },
  within_month: { label: "1 Month", color: "text-indigo-400 border-indigo-900/50 bg-indigo-950/30" },
  no_rush: { label: "No Rush", color: "text-zinc-400 border-zinc-800 bg-zinc-900/30" },
};

const COLUMNS = [
  { id: "new", label: "New", color: "border-blue-900/50 text-blue-400 bg-blue-950/10" },
  { id: "contacted", label: "Contacted", color: "border-indigo-900/50 text-indigo-400 bg-indigo-950/10" },
  { id: "qualified", label: "Qualified", color: "border-amber-900/50 text-amber-400 bg-amber-950/10" },
  { id: "appointment_set", label: "Booking Set", color: "border-pink-900/50 text-pink-400 bg-pink-950/10" },
  { id: "won", label: "Won", color: "border-emerald-900/50 text-emerald-400 bg-emerald-950/10" },
  { id: "lost", label: "Lost", color: "border-zinc-800 text-zinc-400 bg-zinc-900/10" },
];

export default function LeadsPage() {
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchLeads = async () => {
    try {
      const res = await fetch("/api/leads");
      if (res.ok) {
        const json = await res.json();
        setLeads(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      // Optimistic update
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
      );

      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: leadId, status: newStatus }),
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }
    } catch (err) {
      console.error(err);
      fetchLeads(); // rollback
    }
  };

  const filteredLeads = leads.filter((l) => {
    const q = searchQuery.toLowerCase();
    const name = (l.client_name || "").toLowerCase();
    const vehicle = `${l.vehicle_year || ""} ${l.vehicle_make || ""} ${l.vehicle_model || ""}`.toLowerCase();
    const film = (l.film_type || "").toLowerCase();
    const source = (l.source || "").toLowerCase();
    return name.includes(q) || vehicle.includes(q) || film.includes(q) || source.includes(q);
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Search */}
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search leads by name, vehicle, film..."
            className="w-full pl-9 pr-4 py-2 bg-zinc-950/80 border border-zinc-800 text-zinc-200 placeholder-zinc-500 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition"
          />
        </div>

        {/* View toggle & Action */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-0.5 flex">
            <button
              onClick={() => setView("kanban")}
              className={cn(
                "p-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition",
                view === "kanban"
                  ? "bg-zinc-850 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "p-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition",
                view === "list"
                  ? "bg-zinc-850 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <List className="w-3.5 h-3.5" />
              List View
            </button>
          </div>
        </div>
      </div>

      {/* Main content area */}
      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : view === "kanban" ? (
        /* KANBAN BOARD */
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 items-start overflow-x-auto pb-4 scrollbar-thin">
          {COLUMNS.map((col) => {
            const columnLeads = filteredLeads.filter((l) => l.status === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col min-w-[220px] rounded-2xl border border-zinc-900/80 bg-zinc-950/20 backdrop-blur-md overflow-hidden"
              >
                {/* Column Title */}
                <div className={cn("p-3 border-b flex items-center justify-between", col.color)}>
                  <span className="text-xs font-bold uppercase tracking-wider">{col.label}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-900/80 text-zinc-400">
                    {columnLeads.length}
                  </span>
                </div>

                {/* Column Body Cards */}
                <div className="p-2 space-y-2.5 min-h-[400px] max-h-[600px] overflow-y-auto scrollbar-none">
                  {columnLeads.length === 0 ? (
                    <div className="h-20 border border-dashed border-zinc-900 rounded-xl flex items-center justify-center text-[10px] text-zinc-600">
                      Drag leads here
                    </div>
                  ) : (
                    columnLeads.map((lead) => {
                      const tier = lead.tier as keyof typeof TIER_BADGES;
                      const Badge = TIER_BADGES[tier] || TIER_BADGES.cold;
                      const TierIcon = Badge.icon;
                      
                      const urgency = lead.urgency as keyof typeof URGENCY_BADGES;
                      const urgencyBadge = URGENCY_BADGES[urgency];

                      const vehicle = `${lead.vehicle_year || ""} ${lead.vehicle_make || ""} ${lead.vehicle_model || ""}`.trim();

                      return (
                        <motion.div
                          key={lead.id}
                          layoutId={lead.id}
                          className="p-3 border border-zinc-900/80 hover:border-zinc-800 bg-zinc-950/80 rounded-xl space-y-3 cursor-pointer group hover:bg-zinc-900/20 transition relative"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <Link href={`/leads/${lead.id}`} className="flex-1 hover:underline">
                              <span className="text-xs font-bold text-white block truncate leading-snug">
                                {lead.client_name}
                              </span>
                            </Link>
                            {lead.score !== null && (
                              <span className={cn("px-1.5 py-0.5 text-[9px] font-bold rounded border flex items-center gap-0.5 shrink-0", Badge.bg)}>
                                <TierIcon className="w-2.5 h-2.5" />
                                {lead.score}
                              </span>
                            )}
                          </div>

                          <div className="text-[10px] text-zinc-400 space-y-1">
                            {vehicle && (
                              <span className="block truncate font-mono text-zinc-500">
                                {vehicle}
                              </span>
                            )}
                            <span className="block truncate text-zinc-400 font-medium">
                              {lead.film_type?.replace(/_/g, " ").toUpperCase() || "standard film"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-zinc-900">
                            {urgencyBadge ? (
                              <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border", urgencyBadge.color)}>
                                {urgencyBadge.label}
                              </span>
                            ) : (
                              <span className="text-[9px] text-zinc-600 font-mono">No Urgency</span>
                            )}

                            {/* Dropdown status switcher */}
                            <select
                              value={lead.status}
                              onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                              className="text-[9px] bg-zinc-900 border border-zinc-800 text-zinc-400 rounded px-1.5 py-0.5 focus:outline-none"
                            >
                              {COLUMNS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* DATA TABLE VIEW */
        <div className="border border-zinc-900/80 bg-zinc-950/20 backdrop-blur-md rounded-2xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-900 bg-zinc-900/20 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                <th className="p-4">Client Name</th>
                <th className="p-4">AI Score</th>
                <th className="p-4">Source</th>
                <th className="p-4">Vehicle details</th>
                <th className="p-4">Urgency</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-xs">
              {filteredLeads.map((lead) => {
                const tier = lead.tier as keyof typeof TIER_BADGES;
                const Badge = TIER_BADGES[tier] || TIER_BADGES.cold;
                const TierIcon = Badge.icon;
                
                const urgency = lead.urgency as keyof typeof URGENCY_BADGES;
                const urgencyBadge = URGENCY_BADGES[urgency];

                const vehicle = `${lead.vehicle_year || ""} ${lead.vehicle_make || ""} ${lead.vehicle_model || ""}`.trim();
                const colMatch = COLUMNS.find((c) => c.id === lead.status);

                return (
                  <tr key={lead.id} className="hover:bg-zinc-900/10 group">
                    <td className="p-4 font-bold text-white">
                      <div className="flex flex-col">
                        <span>{lead.client_name}</span>
                        <span className="text-[10px] text-zinc-500 font-mono font-normal">{lead.client_email}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      {lead.score !== null ? (
                        <span className={cn("px-2 py-0.5 text-[10px] font-bold rounded-full border inline-flex items-center gap-1", Badge.bg)}>
                          <TierIcon className="w-3.5 h-3.5" />
                          {lead.score} ({Badge.label})
                        </span>
                      ) : (
                        <span className="text-zinc-600 font-mono">Unscored</span>
                      )}
                    </td>
                    <td className="p-4 text-zinc-400 capitalize">
                      {lead.source?.replace(/_/g, " ")}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col text-zinc-400">
                        <span>{vehicle || "No Vehicle details"}</span>
                        <span className="text-[10px] text-zinc-500 font-medium">
                          {lead.film_type?.replace(/_/g, " ").toUpperCase() || "standard film"}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      {urgencyBadge ? (
                        <span className={cn("px-2.5 py-0.5 text-[9px] font-bold rounded-full border", urgencyBadge.color)}>
                          {urgencyBadge.label}
                        </span>
                      ) : (
                        <span className="text-zinc-600 font-mono">Unspecified</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={cn("px-2 py-0.5 text-[10px] font-bold rounded-full border uppercase tracking-wide", colMatch?.color || "text-zinc-400 bg-zinc-900/40 border-zinc-800")}>
                        {colMatch?.label || lead.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-400 hover:text-indigo-300 transition hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View profile
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredLeads.length === 0 && (
            <div className="p-16 text-center text-zinc-500 flex flex-col items-center justify-center gap-2">
              <span>No leads found matching your search.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
