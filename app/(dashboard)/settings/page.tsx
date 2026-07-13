"use client";

import React, { useState, useEffect } from "react";
import {
  Settings,
  Key,
  Wrench,
  BookOpen,
  CheckCircle,
  AlertTriangle,
  Play,
  Terminal,
  Database,
  Cpu,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"apis" | "dev" | "prompts">("apis");
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const json = await res.json();
        setStatus(json);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const triggerMockLead = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/leads/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: "Elon",
          last_name: "Musk",
          phone: "+16475551234",
          email: "elon@tesla.com",
          source: "website_form",
          vehicle_type: "sedan",
          vehicle_year: 2026,
          vehicle_make: "Tesla",
          vehicle_model: "Model S Plaid",
          film_type: "ceramic_tint",
          zip_code: "M5V 2L7",
          city: "Toronto",
          province: "ON",
          urgency: "asap",
          is_commercial: false,
          budget_min: 600,
          budget_max: 900,
          notes: "Need premium heat rejection film. GTA Toronto pickup.",
        }),
      });

      if (res.ok) {
        alert("Mock Hot Lead captured successfully! Refresh leads page to view pipeline status.");
      } else {
        alert("Mock intake failed.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          System Configuration & Developer Settings
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Monitor API integration keys, toggle developer test modes, and trigger database seed simulations.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-zinc-900 flex gap-4 text-xs font-semibold">
        <button
          onClick={() => setActiveTab("apis")}
          className={cn(
            "pb-2 border-b-2 transition flex items-center gap-1.5",
            activeTab === "apis"
              ? "border-indigo-500 text-white"
              : "border-transparent text-zinc-400 hover:text-white"
          )}
        >
          <Key className="w-3.5 h-3.5" />
          API Integrations
        </button>
        <button
          onClick={() => setActiveTab("dev")}
          className={cn(
            "pb-2 border-b-2 transition flex items-center gap-1.5",
            activeTab === "dev"
              ? "border-indigo-500 text-white"
              : "border-transparent text-zinc-400 hover:text-white"
          )}
        >
          <Wrench className="w-3.5 h-3.5" />
          Developer Sandbox
        </button>
        <button
          onClick={() => setActiveTab("prompts")}
          className={cn(
            "pb-2 border-b-2 transition flex items-center gap-1.5",
            activeTab === "prompts"
              ? "border-indigo-500 text-white"
              : "border-transparent text-zinc-400 hover:text-white"
          )}
        >
          <BookOpen className="w-3.5 h-3.5" />
          AI Prompt Guidelines
        </button>
      </div>

      {loading ? (
        <div className="h-48 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* TAB 1: API INTEGRATIONS */}
          {activeTab === "apis" && status && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { name: "Supabase DB Core", key: "supabase", desc: "User profiles, timelines & logs database store" },
                { name: "Twilio voice & SMS", key: "twilio", desc: "Inbound slot booking calls & followup SMS" },
                { name: "Resend Email Blast", key: "resend", desc: "Automated booking notifications & review requests" },
                { name: "TintWiz CRM Client", key: "tintwiz", desc: "Customer details push & job synchronizations" },
                { name: "ElevenLabs TTS", key: "elevenlabs", desc: "Mu-law 8kHz voice rendering frames" },
                { name: "Google Calendar Sync", key: "google_calendar", desc: "Consultation availability and bookings" },
              ].map((api) => {
                const isConfigured = status.keys[api.key];
                return (
                  <div
                    key={api.key}
                    className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <span className="font-bold text-white block">
                        {api.name}
                      </span>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-medium">
                        {api.desc}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      {isConfigured ? (
                        <span className="px-2.5 py-0.5 text-[9px] font-bold rounded-full border border-emerald-900/50 bg-emerald-950/45 text-emerald-400 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          Configured
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-[9px] font-bold rounded-full border border-amber-900/50 bg-amber-950/45 text-amber-400 flex items-center gap-1" title="Falling back to Test Mode mockup simulation">
                          <AlertTriangle className="w-3 h-3" />
                          Mock Mode
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: DEVELOPER SANDBOX */}
          {activeTab === "dev" && status && (
            <div className="space-y-4 max-w-xl">
              {/* Simulation status */}
              <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-2 text-xs">
                <span className="font-bold text-white block">Active Sandbox Environment</span>
                <p className="text-[10px] text-zinc-400 leading-relaxed font-medium">
                  When <strong>TEST_MODE</strong> is active, external integrations (SMS sending, Resend emails, Google Calendar bookings, and TintWiz jobs) bypass network endpoints and execute mock latency routines, logging all outcomes locally.
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-mono font-bold text-zinc-350">
                    TEST_MODE: {status.test_mode ? "ENABLED (Simulation Active)" : "DISABLED (Live Production)"}
                  </span>
                </div>
              </div>

              {/* Seed Mock Lead */}
              <div className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-3 text-xs">
                <span className="font-bold text-white block flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-indigo-400" />
                  Trigger Pipeline Simulation
                </span>
                <p className="text-[10px] text-zinc-400 leading-relaxed font-medium">
                  Ingest a mock prospect lead (Elon Musk, Tesla Model S, Ceramic Tinting request from Toronto) directly into the API intake pipeline. This immediately tests PII tokenization, load-balanced representative allocation, AI qualification scoring, and SMS followup queues.
                </p>
                <button
                  onClick={triggerMockLead}
                  disabled={seeding}
                  className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow transition disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  {seeding ? "Ingesting..." : "Ingest Mock Hot Lead"}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: AI PROMPT GUIDELINES */}
          {activeTab === "prompts" && (
            <div className="space-y-4">
              {[
                {
                  title: "Lead Scoring Model (Claude Prompt)",
                  icon: Cpu,
                  prompt: `Scrub message and notes text of PII. Analyze signals: vehicle details (sedan, SUV, fleet), film types (ceramic, standard, PPF), budget minimums, location proximity (GTA, Toronto, Burlington), and urgency indicators. Calculate score (0-100), assign Tier (Hot >= 75 / Warm 40-74 / Cold < 40), and generate natural qualification reasoning.`
                },
                {
                  title: "Multi-Agent Graph Orchestration",
                  icon: Terminal,
                  prompt: `Choose route intents: "lead_agent" (qualifications/lists), "appointment_agent" (bookings/schedules), "crm_agent" (TintWiz job status), "analytics_agent" (KPI summaries), or "general" (conversational greetings). Return JSON structure detailing thoughts, action triggers, and delegate responses.`
                }
              ].map((p, idx) => {
                const Icon = p.icon;
                return (
                  <div
                    key={idx}
                    className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl space-y-2 text-xs"
                  >
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Icon className="w-4 h-4 text-indigo-400" />
                      {p.title}
                    </span>
                    <pre className="p-3 border border-zinc-900 bg-zinc-950 rounded-xl font-mono text-[9px] text-zinc-400 leading-relaxed whitespace-pre-wrap select-all">
                      {p.prompt}
                    </pre>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
