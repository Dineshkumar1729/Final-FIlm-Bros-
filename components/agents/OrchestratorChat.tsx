"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Bot,
  User,
  Sparkles,
  RefreshCw,
  Terminal,
  Activity,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  TrendingUp,
  Calendar,
  Layers,
} from "lucide-react";
import type { ChatMessageResult } from "@/agents/orchestrator";

interface ChatMessage {
  id: string;
  sender: "user" | "agent";
  text: string;
  timestamp: Date;
  route?: ChatMessageResult["route"];
  thoughts?: string[];
  actions?: string[];
}

export default function OrchestratorChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "agent",
      text: "Hello! I am the Film Bros Multi-Agent Orchestrator. Ask me about leads scoring, booking calendars, TintWiz job states, or dashboard analytics and I will delegate your request to the correct specialist sub-agent.",
      timestamp: new Date(),
      route: "general",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || sending) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/agents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend }),
      });

      if (!res.ok) {
        throw new Error(`Chat API error: ${res.statusText}`);
      }

      const json = await res.json();
      const result: ChatMessageResult = json.data;

      const agentMsg: ChatMessage = {
        id: `agent_${Date.now()}`,
        sender: "agent",
        text: result.response,
        timestamp: new Date(),
        route: result.route,
        thoughts: result.thoughts,
        actions: result.actions,
      };

      setMessages((prev) => [...prev, agentMsg]);
      // Auto-expand thoughts for new agent messages to show off agent logic
      setExpandedId(agentMsg.id);
    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `error_${Date.now()}`,
          sender: "agent",
          text: `Sorry, I encountered an error communicating with the agent graph: ${err.message || String(err)}`,
          timestamp: new Date(),
          route: "general",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const routeBadges: Record<string, { label: string; color: string; bg: string; border: string }> = {
    lead_agent: { label: "Lead Specialist", color: "text-blue-400", bg: "bg-blue-950/40", border: "border-blue-900/50" },
    appointment_agent: { label: "Booking Specialist", color: "text-pink-400", bg: "bg-pink-950/40", border: "border-pink-900/50" },
    crm_agent: { label: "TintWiz Client", color: "text-fuchsia-400", bg: "bg-fuchsia-950/40", border: "border-fuchsia-900/50" },
    analytics_agent: { label: "Analytics Specialist", color: "text-emerald-400", bg: "bg-emerald-950/40", border: "border-emerald-900/50" },
    general: { label: "Orchestrator Core", color: "text-zinc-400", bg: "bg-zinc-900/40", border: "border-zinc-800" },
  };

  return (
    <div className="flex flex-col h-[600px] border border-zinc-800/80 bg-zinc-950/20 backdrop-blur-md rounded-2xl overflow-hidden">
      {/* Widget Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/30">
        <div className="flex items-center space-x-3">
          <span className="p-2 rounded-xl bg-indigo-950 border border-indigo-900 text-indigo-400 shadow-md">
            <Bot className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-white">AI Multi-Agent Command Panel</h3>
            <p className="text-[10px] text-zinc-500 font-mono">Status: ACTIVE | LangGraph Router</p>
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs text-zinc-400 font-medium">Online</span>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4 scrollbar-thin">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isAgent = msg.sender === "agent";
            const badge = msg.route ? routeBadges[msg.route] : null;
            const isThoughtsExpanded = expandedId === msg.id;

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex flex-col ${isAgent ? "items-start" : "items-end"} space-y-1.5 max-w-[85%] ${
                  isAgent ? "mr-auto" : "ml-auto"
                }`}
              >
                {/* Bubble message */}
                <div
                  className={`p-3.5 rounded-2xl text-sm leading-relaxed border ${
                    isAgent
                      ? "bg-zinc-900/40 text-zinc-200 border-zinc-800/80"
                      : "bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-950/50"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    {isAgent ? (
                      <Bot className="w-3.5 h-3.5 text-indigo-400" />
                    ) : (
                      <User className="w-3.5 h-3.5 text-indigo-200" />
                    )}
                    <span className="text-[10px] text-zinc-400 font-medium">
                      {isAgent ? "AI Agent" : "You"}
                    </span>
                    {isAgent && badge && (
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${badge.bg} ${badge.color} ${badge.border}`}>
                        {badge.label.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-zinc-200">{msg.text}</p>
                </div>

                {/* Sub-agent routing thought log box */}
                {isAgent && msg.thoughts && msg.thoughts.length > 0 && (
                  <div className="w-full border border-zinc-900 bg-zinc-950/40 rounded-xl overflow-hidden text-xs">
                    <div
                      onClick={() => setExpandedId(isThoughtsExpanded ? null : msg.id)}
                      className="flex items-center justify-between p-2 cursor-pointer hover:bg-zinc-900/30 text-[10px] text-zinc-500 font-mono"
                    >
                      <span className="flex items-center gap-1">
                        <Terminal className="w-3 h-3 text-indigo-400" />
                        BEHIND THE SCENES: ROUTING LOGS
                      </span>
                      <span>
                        {isThoughtsExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </span>
                    </div>
                    
                    <AnimatePresence>
                      {isThoughtsExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className="px-3 pb-3 pt-1 border-t border-zinc-900 space-y-2 font-mono text-[10px] leading-relaxed text-zinc-400"
                        >
                          <div className="space-y-1">
                            <span className="text-zinc-500 font-bold block">[THOUGHTS]</span>
                            {msg.thoughts.map((thought, idx) => (
                              <p key={idx}>&gt; {thought}</p>
                            ))}
                          </div>
                          {msg.actions && msg.actions.length > 0 && (
                            <div className="space-y-1 pt-1.5 border-t border-zinc-900">
                              <span className="text-zinc-500 font-bold block">[ACTIONS EXECUTED]</span>
                              {msg.actions.map((act, idx) => (
                                <p key={idx} className="text-indigo-400">
                                  * {act}
                                </p>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            );
          })}
          {sending && (
            <div className="flex items-center space-x-2 mr-auto p-4 bg-zinc-900/20 border border-zinc-900 rounded-2xl">
              <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
              <span className="text-xs text-zinc-500">Agent orchestrator deciding route...</span>
            </div>
          )}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Inquiries Panel */}
      <div className="p-3 bg-zinc-950/40 border-t border-zinc-900 flex flex-wrap gap-2">
        {[
          { label: "Check Bookings", text: "what is our calendar availability for booking consultation?", icon: Calendar },
          { label: "Query KPIs", text: "show me dashboard KPI summaries and sales stats", icon: TrendingUp },
          { label: "TintWiz Logs", text: "retrieve our recent TintWiz job sync logs status", icon: Layers },
          { label: "Help Command", text: "what specialist agents are configured in the network?", icon: HelpCircle },
        ].map((chip) => {
          const ChipIcon = chip.icon;
          return (
            <button
              key={chip.label}
              onClick={() => handleSend(chip.text)}
              disabled={sending}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900/40 hover:bg-zinc-800/60 border border-zinc-800 text-[10px] text-zinc-400 hover:text-zinc-200 rounded-lg transition disabled:opacity-50"
            >
              <ChipIcon className="w-3 h-3 text-indigo-400" />
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Input Form Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="p-4 border-t border-zinc-800 bg-zinc-900/30 flex items-center space-x-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder="Ask orchestrator to execute actions..."
          className="flex-1 px-4 py-2.5 bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition disabled:opacity-40 shadow-lg shadow-indigo-950"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
