"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  FileText,
  UserPlus,
  DollarSign,
  RefreshCw,
  FileEdit,
  UserCheck,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { TimelineEvent, TimelineEventType } from "@/types";

interface CustomerTimelineProps {
  leadId?: string;
  customerId?: string;
}

const EVENT_CONFIG: Record<
  TimelineEventType,
  { icon: React.ComponentType<any>; color: string; bg: string; border: string }
> = {
  lead_created: { icon: UserPlus, color: "text-blue-400", bg: "bg-blue-950/40", border: "border-blue-900/50" },
  lead_scored: { icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-950/40", border: "border-emerald-900/50" },
  lead_assigned: { icon: UserCheck, color: "text-purple-400", bg: "bg-purple-950/40", border: "border-purple-900/50" },
  sms_sent: { icon: MessageSquare, color: "text-cyan-400", bg: "bg-cyan-950/40", border: "border-cyan-900/50" },
  sms_received: { icon: MessageSquare, color: "text-indigo-400", bg: "bg-indigo-950/40", border: "border-indigo-900/50" },
  email_sent: { icon: Mail, color: "text-sky-400", bg: "bg-sky-950/40", border: "border-sky-900/50" },
  call_initiated: { icon: Phone, color: "text-teal-400", bg: "bg-teal-950/40", border: "border-teal-900/50" },
  call_received: { icon: Phone, color: "text-orange-400", bg: "bg-orange-950/40", border: "border-orange-900/50" },
  call_completed: { icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-950/40", border: "border-emerald-900/50" },
  appointment_created: { icon: Calendar, color: "text-pink-400", bg: "bg-pink-950/40", border: "border-pink-900/50" },
  appointment_confirmed: { icon: Calendar, color: "text-rose-400", bg: "bg-rose-950/40", border: "border-rose-900/50" },
  appointment_cancelled: { icon: AlertCircle, color: "text-red-400", bg: "bg-red-950/40", border: "border-red-900/50" },
  appointment_completed: { icon: CheckCircle2, color: "text-green-400", bg: "bg-green-950/40", border: "border-green-900/50" },
  estimate_sent: { icon: FileText, color: "text-amber-400", bg: "bg-amber-950/40", border: "border-amber-900/50" },
  job_started: { icon: Clock, color: "text-violet-400", bg: "bg-violet-950/40", border: "border-violet-900/50" },
  job_completed: { icon: CheckCircle2, color: "text-green-400", bg: "bg-green-950/40", border: "border-green-900/50" },
  payment_received: { icon: DollarSign, color: "text-lime-400", bg: "bg-lime-950/40", border: "border-lime-900/50" },
  tintwiz_sync: { icon: RefreshCw, color: "text-fuchsia-400", bg: "bg-fuchsia-950/40", border: "border-fuchsia-900/50" },
  ai_action: { icon: FileText, color: "text-purple-400", bg: "bg-purple-950/40", border: "border-purple-900/50" },
  human_override: { icon: FileEdit, color: "text-amber-400", bg: "bg-amber-950/40", border: "border-amber-900/50" },
  note_added: { icon: FileText, color: "text-slate-400", bg: "bg-slate-900/40", border: "border-slate-800/50" },
};

export default function CustomerTimeline({ leadId, customerId }: CustomerTimelineProps) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchTimeline = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const param = leadId ? `leadId=${leadId}` : `customerId=${customerId}`;
      const res = await fetch(`/api/timeline?${param}`);
      if (!res.ok) {
        throw new Error(`Failed to load timeline: ${res.statusText}`);
      }
      
      const data = await res.json();
      setEvents(data.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to retrieve customer timeline");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (leadId || customerId) {
      fetchTimeline();
    }
  }, [leadId, customerId]);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-4">
        <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-zinc-400 text-sm">Loading interaction timeline...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-2 border border-red-900/30 rounded-xl bg-red-950/10 p-4">
        <AlertCircle className="w-8 h-8 text-red-500" />
        <p className="text-red-400 text-sm font-semibold">Error Loading Timeline</p>
        <p className="text-zinc-400 text-xs text-center">{error}</p>
        <button
          onClick={fetchTimeline}
          className="mt-2 px-3 py-1.5 bg-red-900/20 hover:bg-red-900/40 text-red-300 text-xs rounded-lg transition"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center border border-zinc-800/50 rounded-xl bg-zinc-950/20">
        <Clock className="w-8 h-8 text-zinc-600 mb-2" />
        <p className="text-zinc-400 text-sm font-semibold">No Timeline Events</p>
        <p className="text-zinc-500 text-xs mt-1">Interactions will appear here as they occur.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header / Refresh utility */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">
          Interaction History
        </h3>
        <button
          onClick={fetchTimeline}
          disabled={loading}
          className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-lg transition disabled:opacity-50"
          title="Refresh Timeline"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Vertical Timeline Tree */}
      <div className="relative border-l border-zinc-800 ml-4 pl-8 space-y-6">
        <AnimatePresence initial={false}>
          {events.map((event, index) => {
            const config = EVENT_CONFIG[event.event_type] || EVENT_CONFIG.note_added;
            const Icon = config.icon;
            const isExpanded = expandedId === event.id;

            return (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25, delay: Math.min(index * 0.05, 0.4) }}
                className="relative"
              >
                {/* Node icon placement */}
                <span className={`absolute -left-[44px] top-1.5 flex items-center justify-center w-8 h-8 rounded-full border ${config.border} ${config.bg} ${config.color} ring-4 ring-zinc-950`}>
                  <Icon className="w-4 h-4" />
                </span>

                {/* Card body wrapper */}
                <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 backdrop-blur-md hover:bg-zinc-900/50 transition duration-200">
                  <div
                    className="flex items-start justify-between cursor-pointer"
                    onClick={() => toggleExpand(event.id)}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-zinc-200">{event.title}</p>
                      {event.description && (
                        <p className="text-xs text-zinc-400 leading-relaxed pr-6">{event.description}</p>
                      )}
                    </div>
                    <div className="flex items-center space-x-3 text-right">
                      <span className="text-[10px] text-zinc-500 whitespace-nowrap">
                        {formatDate(event.created_at)}
                      </span>
                      {event.metadata && Object.keys(event.metadata).length > 0 && (
                        <span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-zinc-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-zinc-500" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Expandable Details Container */}
                  <AnimatePresence>
                    {isExpanded && event.metadata && Object.keys(event.metadata).length > 0 && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 pt-3 border-t border-zinc-800 space-y-2 text-xs">
                          {event.metadata && (event.metadata as any).reason && (
                            <div className="bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-800/60">
                              <p className="text-zinc-400 font-semibold mb-0.5">Reason / Notes:</p>
                              <p className="text-zinc-300 leading-relaxed">{String((event.metadata as any).reason)}</p>
                            </div>
                          )}
                          {event.metadata && (event.metadata as any).original_content && (
                            <div className="bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-800/60">
                              <p className="text-zinc-400 font-semibold mb-0.5">Original Proposal Draft:</p>
                              <p className="text-zinc-300 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                                {String((event.metadata as any).original_content)}
                              </p>
                            </div>
                          )}
                          <div className="bg-zinc-950/40 p-2 rounded-lg">
                            <span className="text-[10px] text-zinc-500 font-semibold block mb-1">
                              SYSTEM METADATA
                            </span>
                            <pre className="text-[10px] text-zinc-400 overflow-x-auto p-1 font-mono">
                              {JSON.stringify(event.metadata, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
