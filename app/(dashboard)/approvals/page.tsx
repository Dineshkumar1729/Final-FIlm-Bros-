"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  CheckCircle,
  X,
  MessageSquare,
  Mail,
  Shield,
  Calendar,
  DollarSign,
  AlertTriangle,
  Edit3,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TYPE_STYLING = {
  sms_draft: { label: "SMS Draft", bg: "bg-indigo-950/40 text-indigo-400 border-indigo-900/50", icon: MessageSquare },
  email_draft: { label: "Email Draft", bg: "bg-blue-950/40 text-blue-400 border-blue-900/50", icon: Mail },
  quote: { label: "Quote Draft", bg: "bg-emerald-950/40 text-emerald-400 border-emerald-900/50", icon: DollarSign },
  appointment_booking: { label: "Booking Request", bg: "bg-pink-950/40 text-pink-400 border-pink-900/50", icon: Calendar },
  ai_action: { label: "AI Action", bg: "bg-purple-950/40 text-purple-400 border-purple-900/50", icon: Shield },
  lead_response: { label: "Lead Reply", bg: "bg-amber-950/40 text-amber-400 border-amber-900/50", icon: MessageSquare },
};

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [detokMap, setDetokMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Editing state
  const [editedTexts, setEditedTexts] = useState<Record<string, string>>({});
  
  // Rejection state
  const [rejectionTarget, setRejectionTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadApprovals = async () => {
    try {
      const res = await fetch("/api/approvals?status=pending");
      if (res.ok) {
        const json = await res.json();
        const items = json.data || [];
        setApprovals(items);

        // 1. Gather all tokens for batch detokenization
        const tokens: string[] = [];
        items.forEach((item: any) => {
          if (item.leads?.name_token) tokens.push(item.leads.name_token);
        });

        if (tokens.length > 0) {
          const detokRes = await fetch("/api/detokenize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tokens }),
          });
          if (detokRes.ok) {
            const detokJson = await detokRes.json();
            setDetokMap(detokJson.detokenized || {});
          }
        }

        // Initialize edit boxes with original content
        const texts: Record<string, string> = {};
        items.forEach((item: any) => {
          texts[item.id] = item.edited_content || item.ai_content || "";
        });
        setEditedTexts(texts);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const handleDecision = async (approvalId: string, decision: "approved" | "rejected") => {
    try {
      // Optimistic update
      setApprovals((prev) => prev.filter((item) => item.id !== approvalId));

      const payload: Record<string, any> = {
        approvalId,
        decision,
      };

      if (decision === "approved") {
        payload.editedContent = editedTexts[approvalId];
      } else {
        payload.rejectionReason = rejectReason;
        setRejectionTarget(null);
        setRejectReason("");
      }

      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Failed to process approval");
      }
    } catch (err) {
      console.error(err);
      loadApprovals(); // rollback
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Shield className="w-5 h-5 text-indigo-400" />
          Human-in-the-Loop AI Approval Queue
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Review, edit, and authorize messages and quotes drafted by AI agents before dispatch.
        </p>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.length === 0 ? (
            <div className="p-16 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
              <CheckCircle className="w-8 h-8 text-zinc-700" />
              <span>All clear! No pending actions awaiting approval.</span>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {approvals.map((item) => {
                const style = TYPE_STYLING[item.type as keyof typeof TYPE_STYLING] || TYPE_STYLING.ai_action;
                const TypeIcon = style.icon;
                const clientName = item.leads?.name_token ? detokMap[item.leads.name_token] : "Valued Client";

                return (
                  <motion.div
                    key={item.id}
                    layout
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border inline-flex items-center gap-1 uppercase tracking-wider", style.bg)}>
                            <TypeIcon className="w-3 h-3" />
                            {style.label}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-500 font-medium">
                          Recipient: <span className="text-zinc-350">{clientName || "Unknown Client"}</span>
                        </p>
                      </div>

                      <span className="text-[9px] text-zinc-600 font-mono">
                        Drafted {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Content Editor Area */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-1">
                        <Edit3 className="w-3.5 h-3.5 text-zinc-500" />
                        AI Draft (Editable)
                      </label>
                      <textarea
                        value={editedTexts[item.id] || ""}
                        onChange={(e) => setEditedTexts({ ...editedTexts, [item.id]: e.target.value })}
                        rows={4}
                        className="w-full p-3 bg-zinc-950 border border-zinc-900 text-xs text-zinc-350 rounded-xl focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                      />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-zinc-900">
                      {rejectionTarget === item.id ? (
                        /* Rejection dialog overlay */
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleDecision(item.id, "rejected");
                          }}
                          className="flex-1 flex items-center gap-2 text-xs"
                        >
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Reason for rejection (required)..."
                            className="flex-1 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-200 focus:outline-none"
                            required
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg transition"
                          >
                            Confirm Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectionTarget(null)}
                            className="p-1.5 text-zinc-500 hover:text-white transition"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        /* Main Buttons */
                        <>
                          <button
                            onClick={() => {
                              setRejectReason("");
                              setRejectionTarget(item.id);
                            }}
                            className="flex items-center gap-1 px-3 py-1.5 bg-zinc-950/80 hover:bg-rose-950/40 border border-zinc-900 hover:border-rose-900/50 text-zinc-500 hover:text-rose-400 rounded-lg text-[10px] font-semibold transition"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject Action
                          </button>

                          <button
                            onClick={() => handleDecision(item.id, "approved")}
                            className="flex items-center gap-1 px-4 py-1.5 bg-indigo-650 hover:bg-indigo-550 text-white rounded-lg text-[10px] font-bold shadow-md shadow-indigo-950 transition"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve & Send
                          </button>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      )}
    </div>
  );
}
