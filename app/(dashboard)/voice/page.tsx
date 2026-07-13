"use client";

import React from "react";
import OrchestratorChat from "@/components/agents/OrchestratorChat";
import { Mic, Radio, Shield } from "lucide-react";

export default function VoicePage() {
  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Mic className="w-6 h-6 text-indigo-400" />
          Voice AI & Agent Command Center
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Monitor conversations, run simulated agent chats, and view specialist agent thought logs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: Voice settings details */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-4">
            <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
              Voice Status
            </h3>
            <div className="text-xs text-zinc-400 space-y-2 leading-relaxed">
              <p>
                <strong>Inbound Handler</strong>: Enabled
              </p>
              <p>
                <strong>Twilio Media Stream</strong>: Active
              </p>
              <p>
                <strong>ASR Engine</strong>: Deepgram Nova-2
              </p>
              <p>
                <strong>TTS Engine</strong>: ElevenLabs (Mulaw 8kHz)
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-4">
            <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-indigo-400" />
              Specialist Graph
            </h3>
            <div className="text-xs text-zinc-400 space-y-2 leading-relaxed">
              <p>&gt; <strong>LeadAgent</strong>: qualified scores</p>
              <p>&gt; <strong>VoiceAgent</strong>: callback scheduling</p>
              <p>&gt; <strong>AppointmentAgent</strong>: slot syncs</p>
              <p>&gt; <strong>CRMAgent</strong>: TintWiz jobs</p>
              <p>&gt; <strong>AnalyticsAgent</strong>: BI summaries</p>
            </div>
          </div>
        </div>

        {/* Right column: Interactive Chat Command Panel */}
        <div className="lg:col-span-2">
          <OrchestratorChat />
        </div>
      </div>
    </div>
  );
}
