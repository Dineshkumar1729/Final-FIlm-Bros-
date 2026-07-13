"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Trash2,
  Edit2,
  AlertTriangle,
  Plus,
  X,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_STYLING = {
  scheduled: "border-blue-900/50 bg-blue-950/40 text-blue-400",
  confirmed: "border-indigo-900/50 bg-indigo-950/40 text-indigo-400",
  in_progress: "border-amber-900/50 bg-amber-950/40 text-amber-400",
  completed: "border-emerald-900/50 bg-emerald-950/40 text-emerald-400",
  cancelled: "border-rose-900/50 bg-rose-950/40 text-rose-400",
  no_show: "border-zinc-800 bg-zinc-900/40 text-zinc-500",
};

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [showBookModal, setShowBookModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState<string | null>(null);

  // Create appointment form fields
  const [newLeadId, setNewLeadId] = useState("");
  const [newServiceType, setNewServiceType] = useState("ceramic_tint");
  const [newStartTime, setNewStartTime] = useState("");
  const [newEndTime, setNewEndTime] = useState("");
  const [newLocation, setNewLocation] = useState("Toronto Shop");
  const [newNotes, setNewNotes] = useState("");

  // Reschedule form fields
  const [reschedStart, setReschedStart] = useState("");
  const [reschedEnd, setReschedEnd] = useState("");

  // Cancel form fields
  const [cancelReason, setCancelReason] = useState("");

  const loadData = async () => {
    try {
      const apptRes = await fetch("/api/appointments");
      const leadRes = await fetch("/api/leads");
      if (apptRes.ok && leadRes.ok) {
        const apptJson = await apptRes.json();
        const leadJson = await leadRes.json();
        setAppointments(apptJson.data || []);
        
        // Filter leads that don't have won/cancelled statuses for scheduling choices
        const filteredLeads = (leadJson.data || []).filter(
          (l: any) => l.status !== "won" && l.status !== "lost"
        );
        setLeads(filteredLeads);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadId || !newStartTime || !newEndTime) return;

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: newLeadId,
          start_time: new Date(newStartTime).toISOString(),
          end_time: new Date(newEndTime).toISOString(),
          service_type: newServiceType,
          location: newLocation,
          notes: newNotes,
        }),
      });

      if (res.ok) {
        setShowBookModal(false);
        setNewLeadId("");
        setNewStartTime("");
        setNewEndTime("");
        setNewNotes("");
        loadData();
      } else {
        const errJson = await res.json();
        alert(`Booking error: ${errJson.error}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showRescheduleModal || !reschedStart || !reschedEnd) return;

    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: showRescheduleModal,
          action: "reschedule",
          start_time: new Date(reschedStart).toISOString(),
          end_time: new Date(reschedEnd).toISOString(),
        }),
      });

      if (res.ok) {
        setShowRescheduleModal(null);
        setReschedStart("");
        setReschedEnd("");
        loadData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showCancelModal) return;

    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: showCancelModal,
          action: "cancel",
          reason: cancelReason,
        }),
      });

      if (res.ok) {
        setShowCancelModal(null);
        setCancelReason("");
        loadData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      {/* Top Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-indigo-400" />
            Technician Schedules & Bay Allocation
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Monitor client consultations, sync Google Calendar events, and reschedule bays.
          </p>
        </div>
        <button
          onClick={() => setShowBookModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-950 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Book Consultation
        </button>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        /* APPOINTMENTS GRID LIST */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {appointments.length === 0 ? (
            <div className="md:col-span-2 p-16 border border-dashed border-zinc-850 rounded-2xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
              <CalendarIcon className="w-8 h-8 text-zinc-700" />
              <span>No scheduled appointments booked yet</span>
            </div>
          ) : (
            appointments.map((appt) => {
              const statusStyling = STATUS_STYLING[appt.status as keyof typeof STATUS_STYLING] || STATUS_STYLING.scheduled;
              const startTime = new Date(appt.start_time).toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              });
              const endTime = new Date(appt.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              return (
                <div
                  key={appt.id}
                  className="p-4 border border-zinc-900 bg-zinc-950/45 backdrop-blur-md rounded-2xl flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="text-sm font-bold text-white block">
                          {appt.client_name}
                        </span>
                        <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wide font-mono block">
                          {appt.service_type?.replace(/_/g, " ")}
                        </span>
                      </div>
                      <span className={cn("px-2 py-0.5 text-[9px] font-bold rounded-full border uppercase tracking-wider", statusStyling)}>
                        {appt.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 text-[10px] text-zinc-400 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>
                          {startTime} - {endTime} ({appt.duration_minutes} min)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>{appt.location || "Toronto Bay 1"}</span>
                      </div>
                    </div>

                    {appt.notes && (
                      <div className="p-2 border border-zinc-900 bg-zinc-950/60 rounded-lg flex gap-1.5 items-start">
                        <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                        <p className="text-[10px] text-zinc-500 leading-relaxed italic">{appt.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Actions buttons */}
                  {appt.status !== "cancelled" && appt.status !== "completed" && (
                    <div className="flex items-center gap-2 pt-2 border-t border-zinc-900">
                      <button
                        onClick={() => {
                          setReschedStart(appt.start_time.substring(0, 16));
                          setReschedEnd(appt.end_time.substring(0, 16));
                          setShowRescheduleModal(appt.id);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-350 hover:text-white rounded-lg text-[10px] font-semibold transition"
                      >
                        <Edit2 className="w-3 h-3" />
                        Reschedule
                      </button>
                      <button
                        onClick={() => {
                          setCancelReason("");
                          setShowCancelModal(appt.id);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-zinc-950/80 hover:bg-rose-950/40 border border-zinc-900 hover:border-rose-900/50 text-zinc-500 hover:text-rose-400 rounded-lg text-[10px] font-semibold transition"
                      >
                        <Trash2 className="w-3 h-3" />
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── MODAL: CREATE BOOKING ── */}
      <AnimatePresence>
        {showBookModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl w-full max-w-md space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-sm font-bold text-white">Book New Consultation</h3>
                <button onClick={() => setShowBookModal(false)} className="text-zinc-500 hover:text-white transition">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleBook} className="space-y-4 text-xs">
                {/* Select Lead */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Select Prospect Lead</label>
                  <select
                    value={newLeadId}
                    onChange={(e) => setNewLeadId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    required
                  >
                    <option value="">-- Choose a lead --</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.client_name} - {l.film_type?.replace(/_/g, " ")} ({l.score !== null ? `${l.score} score` : "unscored"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Service Type */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Service Type</label>
                  <select
                    value={newServiceType}
                    onChange={(e) => setNewServiceType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                  >
                    <option value="ceramic_tint">Ceramic Tinting</option>
                    <option value="standard_tint">Standard Tinting</option>
                    <option value="ppf">Paint Protection Film (PPF)</option>
                    <option value="ceramic_coating">Ceramic Coating</option>
                    <option value="wrap">Wrap</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Start time */}
                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-zinc-400">Start Time</label>
                    <input
                      type="datetime-local"
                      value={newStartTime}
                      onChange={(e) => setNewStartTime(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                      required
                    />
                  </div>

                  {/* End time */}
                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-zinc-400">End Time</label>
                    <input
                      type="datetime-local"
                      value={newEndTime}
                      onChange={(e) => setNewEndTime(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                {/* Location */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Facility Location</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Toronto Shop / Bay 1"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                  />
                </div>

                {/* Notes */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Booking Notes</label>
                  <textarea
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Bay limits, installer specifications..."
                    rows={2}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition"
                >
                  Create Booking
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: RESCHEDULE ── */}
      <AnimatePresence>
        {showRescheduleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl w-full max-w-sm space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-sm font-bold text-white">Reschedule Booking</h3>
                <button onClick={() => setShowRescheduleModal(null)} className="text-zinc-500 hover:text-white transition">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReschedule} className="space-y-4 text-xs">
                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">New Start Time</label>
                  <input
                    type="datetime-local"
                    value={reschedStart}
                    onChange={(e) => setReschedStart(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">New End Time</label>
                  <input
                    type="datetime-local"
                    value={reschedEnd}
                    onChange={(e) => setReschedEnd(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition"
                >
                  Update Schedule
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: CANCEL ── */}
      <AnimatePresence>
        {showCancelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl w-full max-w-sm space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  Cancel Consultation
                </h3>
                <button onClick={() => setShowCancelModal(null)} className="text-zinc-500 hover:text-white transition">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCancel} className="space-y-4 text-xs">
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  Are you sure you want to cancel this booking? This will remove the Google Calendar sync slot and notify the client.
                </p>

                <div className="flex flex-col gap-1.5">
                  <label className="font-semibold text-zinc-400">Reason for Cancellation</label>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Customer conflict / rescheduled callback..."
                    rows={3}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-zinc-200 focus:outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition"
                >
                  Confirm Cancellation
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
