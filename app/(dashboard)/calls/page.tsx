"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  FileText,
  Clock,
  Sparkles,
  User,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";

const DIRECTION_BADGES = {
  inbound: { label: "Inbound", color: "text-emerald-400 border-emerald-900/50 bg-emerald-950/45", icon: PhoneIncoming },
  outbound: { label: "Outbound", color: "text-blue-400 border-blue-900/50 bg-blue-950/45", icon: PhoneOutgoing },
};

const STATUS_BADGES = {
  completed: "text-zinc-400 border-zinc-800 bg-zinc-900/40",
  transferred: "text-indigo-400 border-indigo-900/50 bg-indigo-950/45",
  failed: "text-rose-400 border-rose-900/50 bg-rose-950/45",
  no_answer: "text-amber-400 border-amber-900/50 bg-amber-950/45",
};

export default function CallsPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Custom audio player states
  const [playingId, setPlayingId] = useState<string | null>(null);

  const fetchCalls = async () => {
    try {
      const res = await fetch("/api/calls");
      if (res.ok) {
        const json = await res.json();
        setCalls(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalls();
  }, []);

  const formatDuration = (sec: number | null) => {
    if (!sec) return "0:00";
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const getCleanTranscript = (rawText: string | null) => {
    if (!rawText) return [];
    
    // Split transcript by line breaks and process speaker labels
    return rawText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line, idx) => {
        const match = line.match(/^([^:]+):(.*)$/);
        if (match) {
          return {
            id: idx,
            speaker: match[1].trim(),
            text: match[2].trim(),
          };
        }
        return {
          id: idx,
          speaker: "Dialogue",
          text: line,
        };
      });
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Phone className="w-5 h-5 text-indigo-400" />
          Conversational Call Audit Logs
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Review voice recordings, read AI slot extraction summaries, and inspect complete conversational transcripts.
        </p>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {calls.length === 0 ? (
            <div className="p-16 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
              <Phone className="w-8 h-8 text-zinc-700" />
              <span>No voice calls recorded yet</span>
            </div>
          ) : (
            calls.map((c) => {
              const isExpanded = expandedId === c.id;
              const direction = c.direction as keyof typeof DIRECTION_BADGES;
              const dirBadge = DIRECTION_BADGES[direction] || DIRECTION_BADGES.inbound;
              const DirIcon = dirBadge.icon;

              const statusColor = STATUS_BADGES[c.status as keyof typeof STATUS_BADGES] || "text-zinc-500 bg-zinc-900/40 border-zinc-850";
              const formattedTime = new Date(c.created_at).toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              });

              const transcriptLines = getCleanTranscript(c.transcript);

              return (
                <div
                  key={c.id}
                  className="border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl overflow-hidden"
                >
                  {/* Call summary bar */}
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : c.id)}
                    className="p-4 cursor-pointer hover:bg-zinc-900/15 flex items-center justify-between gap-4 select-none"
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border inline-flex items-center gap-1 uppercase tracking-wider", dirBadge.color)}>
                        <DirIcon className="w-2.5 h-2.5" />
                        {dirBadge.label}
                      </span>
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-white block">
                          {c.client_name}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono block">
                          From: {c.from_number || "Blocked Number"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-[10px] text-zinc-400 font-medium">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{formatDuration(c.duration_seconds)}</span>
                      </div>

                      <span className="text-zinc-650 hidden md:inline">
                        {formattedTime}
                      </span>

                      <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border uppercase tracking-wider", statusColor)}>
                        {c.status}
                      </span>

                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-zinc-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-500" />
                      )}
                    </div>
                  </div>

                  {/* Expansion Details */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        transition={{ duration: 0.15 }}
                        className="border-t border-zinc-900/80 bg-zinc-950/20 text-xs"
                      >
                        <div className="p-4 space-y-4">
                          {/* Audio Player Container */}
                          {c.recording_url && (
                            <div className="p-3 border border-zinc-900 bg-zinc-950 rounded-xl flex items-center justify-between gap-4">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => setPlayingId(playingId === c.id ? null : c.id)}
                                  className="p-2 bg-indigo-650 hover:bg-indigo-550 text-white rounded-xl transition shadow shadow-indigo-950"
                                >
                                  {playingId === c.id ? (
                                    <Pause className="w-3.5 h-3.5" />
                                  ) : (
                                    <Play className="w-3.5 h-3.5 fill-white" />
                                  )}
                                </button>
                                <span className="text-[10px] font-bold text-zinc-350">
                                  {playingId === c.id ? "Playing call recording..." : "Listen to recording"}
                                </span>
                              </div>
                              <div className="flex-1 max-w-xs h-1 rounded-full bg-zinc-900 overflow-hidden relative">
                                <div className={cn("h-full bg-indigo-500", playingId === c.id ? "w-2/3 transition-all duration-[60s]" : "w-0")} />
                              </div>
                              <span className="text-[9px] text-zinc-500 font-mono">
                                {formatDuration(c.duration_seconds)}
                              </span>
                            </div>
                          )}

                          {/* AI Summary Box */}
                          {c.ai_summary && (
                            <div className="p-3 border border-zinc-900 bg-indigo-950/10 rounded-xl space-y-1.5">
                              <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                                <Sparkles className="w-3.5 h-3.5" />
                                AI extraction summary
                              </span>
                              <p className="text-[10px] text-zinc-350 leading-relaxed font-medium">
                                {c.ai_summary}
                              </p>
                            </div>
                          )}

                          {/* Transcript Dialog Flow */}
                          {transcriptLines.length > 0 && (
                            <div className="space-y-2.5">
                              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                                <FileText className="w-3.5 h-3.5" />
                                Interactive Transcript
                              </span>

                              <div className="space-y-3 p-3 border border-zinc-900 bg-zinc-950/60 rounded-xl max-h-60 overflow-y-auto divide-y divide-zinc-900/30 scrollbar-thin">
                                {transcriptLines.map((line) => {
                                  const isRep = line.speaker.toLowerCase().includes("agent") || line.speaker.toLowerCase().includes("assistant") || line.speaker.toLowerCase().includes("system");
                                  return (
                                    <div key={line.id} className="pt-2.5 first:pt-0 flex gap-2">
                                      <div className="w-16 shrink-0 flex items-center gap-1">
                                        {isRep ? (
                                          <Activity className="w-3 h-3 text-indigo-400" />
                                        ) : (
                                          <User className="w-3 h-3 text-emerald-400" />
                                        )}
                                        <span className={cn("text-[9px] font-bold tracking-wide", isRep ? "text-indigo-400" : "text-emerald-400")}>
                                          {line.speaker.toUpperCase()}
                                        </span>
                                      </div>
                                      <p className="flex-1 text-[10px] text-zinc-350 leading-relaxed">
                                        {line.text}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
