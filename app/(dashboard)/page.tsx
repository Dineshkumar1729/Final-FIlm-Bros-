'use client';

import React, { useState } from 'react';
import { LayoutDashboard, ShieldAlert, Calendar, Lock } from 'lucide-react';
import KPICards from '@/components/kpi-cards';
import ActivityFeed from '@/components/activity-feed';
import ApprovalQueueUnified from '@/components/approval-queue-unified';

type UserRole = 'admin' | 'sales' | 'technician';

export default function MissionControlPage() {
  const [currentRole, setCurrentRole] = useState<UserRole>('admin');

  // Simulated technician schedule list
  const mockTechJobs = [
    { id: '1', time: '9:00 AM', client: 'Mississauga Lexus Dealership', film: 'XPEL Prime XR (Ceramic)', duration: '3h', status: 'Completed' },
    { id: '2', time: '1:30 PM', client: 'John Doe Residential (Oakville)', film: 'XPEL Prime XR Plus (Nano-Ceramic)', duration: '2.5h', status: 'Scheduled' },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans antialiased p-6 sm:p-8">
      {/* Top Header bar with RBAC role simulator */}
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-white/5 pb-6 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <LayoutDashboard className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
              FILM BROS COMMAND CENTER
            </h1>
          </div>
          <p className="text-xs text-white/50 mt-1">Autonomous AI Operations Layer • Ontario, Canada</p>
        </div>

        {/* Live RBAC Role Simulator Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-white/40 flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-indigo-400" />
            RBAC Simulator:
          </span>
          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1">
            {(['admin', 'sales', 'technician'] as const).map(role => (
              <button
                key={role}
                onClick={() => setCurrentRole(role)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all capitalize ${
                  currentRole === role
                    ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Grid Rendered Dynamically Based on Role */}
      {currentRole === 'admin' && (
        <main className="space-y-8">
          {/* KPI CARDS (Visible to Admin Only) */}
          <section>
            <KPICards />
          </section>

          {/* Core Dashboard Body */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            {/* Unified Approval Queue */}
            <div className="xl:col-span-8">
              <ApprovalQueueUnified />
            </div>

            {/* Audit Log Feed & Alerts */}
            <div className="xl:col-span-4 space-y-8">
              <ActivityFeed />

              {/* Security Alerts Section */}
              <div className="rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl p-5">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-rose-400 animate-pulse" />
                  Security & Health Status
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-emerald-500/10 bg-emerald-500/5 text-xs text-emerald-400">
                    <span className="font-semibold">All AI Agents Heartbeats</span>
                    <span className="font-bold uppercase tracking-wider text-[10px]">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-white/10 bg-white/5 text-xs text-white/60">
                    <span>Vercel Cron Orchestrator</span>
                    <span className="font-semibold text-white">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-white/10 bg-white/5 text-xs text-white/60">
                    <span>Stripe & Square webhook triggers</span>
                    <span className="font-semibold text-white">Listening</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {currentRole === 'sales' && (
        <main className="space-y-8">
          {/* Sales role gets limited non-revenue counts */}
          <section className="bg-gradient-to-r from-zinc-900 to-black border border-white/10 p-5 rounded-2xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Welcome, Josh (Sales Lead)</h3>
            <p className="text-xs text-white/50 mt-1">Review active follow-ups and approve outreach reactivation copy below.</p>
          </section>

          {/* Only unified queue is visible, logs and ROI KPIs are hidden for Josh */}
          <div className="grid grid-cols-1 gap-8">
            <ApprovalQueueUnified />
          </div>
        </main>
      )}

      {currentRole === 'technician' && (
        <main className="space-y-8 max-w-4xl mx-auto">
          {/* Technicians only see their calendar jobs list */}
          <section className="bg-indigo-500/10 border border-indigo-500/20 p-5 rounded-2xl flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Technician Daily Schedule
              </h3>
              <p className="text-xs text-white/60 mt-1">Ontario Service Hub • GTA Route Schedule</p>
            </div>
            <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-bold px-2 py-0.5 rounded uppercase">
              Tech Access Mode
            </span>
          </section>

          <div className="rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md overflow-hidden">
            <div className="border-b border-white/5 p-4 bg-white/5 font-semibold text-sm">Today's Assigned Film Installations</div>
            <div className="divide-y divide-white/5">
              {mockTechJobs.map(job => (
                <div key={job.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between hover:bg-white/5 transition-all">
                  <div>
                    <span className="text-xs text-indigo-400 font-bold">{job.time}</span>
                    <h4 className="text-sm font-semibold text-white mt-1">{job.client}</h4>
                    <p className="text-xs text-white/40 mt-0.5">Material: {job.film}</p>
                  </div>
                  <div className="flex items-center gap-3 mt-3 sm:mt-0">
                    <span className="text-xs text-white/50 font-semibold">Duration: {job.duration}</span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      job.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {job.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
