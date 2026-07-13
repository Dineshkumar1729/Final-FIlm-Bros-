"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Mail,
  Phone as PhoneIcon,
  Layers,
  ArrowUpRight,
  DollarSign,
} from "lucide-react";
import { cn } from "@/lib/utils";

const JOB_STATUS_STYLING = {
  completed: "bg-emerald-950/40 text-emerald-400 border-emerald-900/50",
  active: "bg-blue-950/40 text-blue-400 border-blue-900/50",
  won: "bg-emerald-950/40 text-emerald-400 border-emerald-900/50",
  pending: "bg-amber-950/40 text-amber-400 border-amber-900/50",
  failed: "bg-rose-950/40 text-rose-400 border-rose-900/50",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCustomers = async () => {
    try {
      const res = await fetch("/api/customers");
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-400" />
          Converted Customer CRM
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Monitor your customer portfolio, associated TintWiz jobs, invoices, and payment statuses.
        </p>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {customers.length === 0 ? (
            <div className="p-16 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
              <Users className="w-8 h-8 text-zinc-700" />
              <span>No converted customers in the CRM yet</span>
            </div>
          ) : (
            customers.map((c) => {
              const jobs = c.tintwiz_jobs || [];
              const totalRevenue = jobs.reduce((sum: number, j: any) => sum + (Number(j.invoice_total) || 0), 0);

              return (
                <div
                  key={c.id}
                  className="p-5 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl flex flex-col gap-4"
                >
                  {/* Top Customer Info */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        {c.client_name}
                        {c.tintwiz_customer_id && (
                          <span className="text-[10px] font-mono font-bold text-indigo-400 px-2 py-0.5 rounded-full bg-indigo-950 border border-indigo-900/40">
                            TintWiz ID: {c.tintwiz_customer_id}
                          </span>
                        )}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-zinc-400">
                        <span className="flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-zinc-500" />
                          {c.client_email}
                        </span>
                        <span className="flex items-center gap-1">
                          <PhoneIcon className="w-3.5 h-3.5 text-zinc-500" />
                          {c.client_phone}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end md:self-auto">
                      {totalRevenue > 0 && (
                        <span className="px-3 py-1 bg-emerald-950/30 border border-emerald-900/50 text-emerald-400 text-[10px] font-bold rounded-xl flex items-center gap-0.5">
                          <DollarSign className="w-3.5 h-3.5" />
                          Total Spends: ${totalRevenue.toFixed(2)}
                        </span>
                      )}
                      
                      {c.lead_id && (
                        <Link
                          href={`/leads/${c.lead_id}`}
                          className="flex items-center gap-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 font-semibold rounded-lg transition"
                        >
                          View timeline
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Customer Jobs details */}
                  {jobs.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-zinc-900">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1 font-mono">
                        <Layers className="w-3.5 h-3.5" />
                        CRM Jobs ({jobs.length})
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {jobs.map((job: any) => {
                          const jobStatus = (job.status || "pending").toLowerCase();
                          const jobBadge = JOB_STATUS_STYLING[jobStatus as keyof typeof JOB_STATUS_STYLING] || "bg-zinc-900 text-zinc-400 border-zinc-800";

                          return (
                            <div
                              key={job.id}
                              className="p-3 border border-zinc-900 bg-zinc-950 rounded-xl flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-1">
                                <span className="font-bold text-white block">
                                  Job #{job.tintwiz_job_id}
                                </span>
                                <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                                  <span>Date: {job.job_date || "Not set"}</span>
                                  {job.invoice_total > 0 && (
                                    <span className="text-zinc-400 font-medium">Invoice: ${job.invoice_total}</span>
                                  )}
                                </div>
                              </div>
                              <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border uppercase tracking-wider shrink-0", jobBadge)}>
                                {job.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
