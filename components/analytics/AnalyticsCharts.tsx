"use client";

import React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface AnalyticsChartsProps {
  chartData: Array<{
    date: string;
    leads: number;
    appointments: number;
    revenue: number;
  }>;
  leadSources: Array<{
    source: string;
    count: number;
    percentage: number;
  }>;
  campaigns: Array<{
    name: string;
    budget: number;
    spend: number;
    leads_generated: number;
    appointments_booked: number;
    revenue_attributed: number;
  }>;
}

const COLORS = [
  "#6366f1", // Indigo
  "#10b981", // Emerald
  "#0ea5e9", // Sky
  "#f59e0b", // Amber
  "#ec4899", // Pink
  "#8b5cf6", // Violet
];

export default function AnalyticsCharts({ chartData, leadSources, campaigns }: AnalyticsChartsProps) {
  // Format Date for Line Chart XAxis (e.g. "Jun 17")
  const formatXAxisDate = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      if (parts.length < 3) return dateStr;
      const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return dateStr;
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
      {/* 1. Inbound Leads and Appointments Trend */}
      <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-4">
        <div>
          <h3 className="text-md font-semibold text-white">Pipeline Activity Trends</h3>
          <p className="text-xs text-zinc-500 mt-0.5">Leads intake vs consultation appointments booked daily</p>
        </div>
        <div className="h-80 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatXAxisDate}
                stroke="#71717a"
                tickLine={false}
              />
              <YAxis stroke="#71717a" tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#09090b",
                  borderColor: "#27272a",
                  borderRadius: "12px",
                  color: "#e4e4e7",
                }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" />
              <Line
                name="Leads Created"
                type="monotone"
                dataKey="leads"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 1 }}
                activeDot={{ r: 6 }}
              />
              <Line
                name="Appointments Booked"
                type="monotone"
                dataKey="appointments"
                stroke="#ec4899"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 1 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Lead Source Channels Share */}
      <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-4">
        <div>
          <h3 className="text-md font-semibold text-white">Lead Acquisition Channels</h3>
          <p className="text-xs text-zinc-500 mt-0.5">Distribution of lead volume across source integrations</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 items-center gap-4">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={leadSources}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="count"
                  nameKey="source"
                >
                  {leadSources.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="#09090b" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#09090b",
                    borderColor: "#27272a",
                    borderRadius: "12px",
                    color: "#e4e4e7",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3">
            {leadSources.map((src, index) => (
              <div key={src.source} className="flex items-center justify-between text-xs p-2 rounded-lg bg-zinc-950/20 border border-zinc-900/50">
                <div className="flex items-center space-x-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-zinc-400 capitalize">{src.source.replace("_", " ")}</span>
                </div>
                <span className="text-zinc-200 font-bold">
                  {src.count} ({src.percentage}%)
                </span>
              </div>
            ))}
            {leadSources.length === 0 && (
              <p className="text-zinc-500 text-xs italic">No channel data available.</p>
            )}
          </div>
        </div>
      </div>

      {/* 3. Campaign Performance and Spend vs ROI */}
      <div className="p-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/20 backdrop-blur-md space-y-4 xl:col-span-2">
        <div>
          <h3 className="text-md font-semibold text-white">Campaign ROI Attribution</h3>
          <p className="text-xs text-zinc-500 mt-0.5">Marketing campaign budget/spend vs attributed sales revenue</p>
        </div>
        <div className="h-80 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={campaigns} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="name" stroke="#71717a" tickLine={false} />
              <YAxis stroke="#71717a" tickLine={false} tickFormatter={formatCurrency} />
              <Tooltip
                formatter={(value: any) => [formatCurrency(Number(value) || 0), ""]}
                contentStyle={{
                  backgroundColor: "#09090b",
                  borderColor: "#27272a",
                  borderRadius: "12px",
                  color: "#e4e4e7",
                }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" />
              <Bar name="Campaign Budget" dataKey="budget" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar name="Actual Spend" dataKey="spend" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar name="Attributed Revenue" dataKey="revenue_attributed" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
