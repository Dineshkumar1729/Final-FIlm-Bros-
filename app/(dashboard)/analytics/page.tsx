"use client";

import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  DollarSign,
  Calendar,
  Sparkles,
  Users,
  RefreshCw,
  AlertCircle,
  BarChart3,
} from "lucide-react";
import AnalyticsCharts from "@/components/analytics/AnalyticsCharts";

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/analytics?days=${days}`);
      if (!res.ok) {
        throw new Error(`Failed to load analytics: ${res.statusText}`);
      }
      const json = await res.json();
      setData(json.data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to load dashboard analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [days]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <RefreshCw className="w-10 h-10 text-indigo-500 animate-spin" />
        <p className="text-zinc-400 text-sm">Loading analytics dashboard...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] border border-red-900/30 rounded-2xl bg-red-950/10 p-6 max-w-lg mx-auto">
        <AlertCircle className="w-10 h-10 text-red-500 mb-2" />
        <p className="text-red-400 text-sm font-semibold">Error Loading Analytics</p>
        <p className="text-zinc-500 text-xs text-center mt-1">{error}</p>
        <button
          onClick={fetchAnalytics}
          className="mt-4 px-4 py-2 bg-red-900/20 hover:bg-red-900/40 text-red-300 text-xs font-semibold rounded-xl transition"
        >
          Try Again
        </button>
      </div>
    );
  }

  const kpis = data?.kpis || {
    totalLeads: 0,
    hotCount: 0,
    warmCount: 0,
    coldCount: 0,
    averageLeadScore: 0,
    totalAppointments: 0,
    scheduledAppts: 0,
    completedAppts: 0,
    cancelledAppts: 0,
    pipelineRevenue: 0,
    actualRevenue: 0,
    conversionRate: 0,
    closeRate: 0,
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header and Filter Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-400" />
            Executive Analytics
          </h2>
          <p className="text-sm text-zinc-400">
            Real-time pipeline metrics, lead conversions, and marketing campaign ROI.
          </p>
        </div>

        <div className="flex items-center space-x-1 bg-zinc-900 border border-zinc-800 p-1 rounded-xl">
          {[
            { label: "7 Days", value: 7 },
            { label: "30 Days", value: 30 },
            { label: "90 Days", value: 90 },
            { label: "1 Year", value: 365 },
          ].map((btn) => (
            <button
              key={btn.value}
              onClick={() => setDays(btn.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition duration-200 ${
                days === btn.value
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {/* KPI 1: Inbound Leads */}
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              Total Inbound Leads
            </span>
            <span className="p-2 rounded-xl bg-blue-950/60 border border-blue-900/50 text-blue-400">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-white tracking-tight">{kpis.totalLeads}</h4>
            <p className="text-[10px] text-zinc-500 mt-1 font-mono">
              Hot: {kpis.hotCount} | Warm: {kpis.warmCount} | Cold: {kpis.coldCount}
            </p>
          </div>
        </div>

        {/* KPI 2: Avg Lead Score */}
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              Average ICP Score
            </span>
            <span className="p-2 rounded-xl bg-emerald-950/60 border border-emerald-900/50 text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-white tracking-tight">
              {kpis.averageLeadScore}
              <span className="text-xs font-medium text-zinc-400 ml-1">/ 100</span>
            </h4>
            <p className="text-[10px] text-zinc-500 mt-1">
              AI model prediction validation index
            </p>
          </div>
        </div>

        {/* KPI 3: Appointments */}
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              Appointments Booked
            </span>
            <span className="p-2 rounded-xl bg-pink-950/60 border border-pink-900/50 text-pink-400">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-white tracking-tight">{kpis.totalAppointments}</h4>
            <p className="text-[10px] text-zinc-500 mt-1 font-mono">
              Set: {kpis.scheduledAppts} | Done: {kpis.completedAppts} | Cancel: {kpis.cancelledAppts}
            </p>
          </div>
        </div>

        {/* KPI 4: Converted Revenue */}
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              Sales Revenue
            </span>
            <span className="p-2 rounded-xl bg-lime-950/60 border border-lime-900/50 text-lime-400">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <div>
            <h4 className="text-2xl font-bold text-white tracking-tight">
              {formatCurrency(kpis.actualRevenue)}
            </h4>
            <p className="text-[10px] text-zinc-500 mt-1 font-mono">
              Pipeline: {formatCurrency(kpis.pipelineRevenue)}
            </p>
          </div>
        </div>
      </div>

      {/* Conversion rates panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/20 backdrop-blur-md flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
              Lead-to-Appointment Rate
            </span>
            <p className="text-xs text-zinc-400 pr-4">Leads that scheduled a business consultation</p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-extrabold text-indigo-400">{kpis.conversionRate}%</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/20 backdrop-blur-md flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
              Consultation-to-Sale Rate
            </span>
            <p className="text-xs text-zinc-400 pr-4">Completed appointments resulting in a won job</p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-extrabold text-emerald-400">{kpis.closeRate}%</span>
          </div>
        </div>
      </div>

      {/* Recharts Panels */}
      {data && (
        <AnalyticsCharts
          chartData={data.chartData}
          leadSources={data.leadSources}
          campaigns={data.campaigns}
        />
      )}
    </div>
  );
}
