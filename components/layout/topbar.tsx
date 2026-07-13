"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Bell, Search, Command, Check, AlertCircle, Info, MessageSquare, Calendar } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface TopbarProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard":   { title: "Command Center",    subtitle: "AI operations overview" },
  "/leads":       { title: "Leads",             subtitle: "Pipeline & lead management" },
  "/appointments":{ title: "Appointments",      subtitle: "Calendar & scheduling" },
  "/calls":       { title: "Calls",             subtitle: "Voice log & recordings" },
  "/customers":   { title: "Customers",         subtitle: "CRM & customer profiles" },
  "/analytics":   { title: "Analytics",         subtitle: "Executive reporting & KPIs" },
  "/campaigns":   { title: "Campaigns",         subtitle: "Marketing & ROI tracking" },
  "/voice":       { title: "Voice AI",          subtitle: "AI agent status & configuration" },
  "/approvals":   { title: "Approval Queue",    subtitle: "Human-in-the-loop review" },
  "/settings":    { title: "Settings",          subtitle: "System configuration" },
};

export function Topbar({ title, subtitle, actions }: TopbarProps) {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const matched = Object.entries(PAGE_TITLES).find(([route]) =>
    route === pathname || pathname.startsWith(route + "/"),
  );

  const pageTitle    = title    ?? matched?.[1].title    ?? "Film Bros";
  const pageSubtitle = subtitle ?? matched?.[1].subtitle ?? "";

  // Fetch unread notifications
  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications?unread=true");
      if (res.ok) {
        const json = await res.json();
        setNotifications(json.data || []);
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    
    // Poll notifications list every 15 seconds for real-time responsiveness
    const timer = setInterval(fetchNotifications, 15000);
    return () => clearInterval(timer);
  }, []);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: [id] }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const markAllAsRead = async () => {
    const ids = notifications.map((n) => n.id);
    if (ids.length === 0) return;
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: ids }),
      });
      if (res.ok) {
        setNotifications([]);
      }
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const getNotificationIcon = (subject: string) => {
    const s = (subject || "").toLowerCase();
    if (s.includes("hot") || s.includes("urgent")) return <AlertCircle className="w-4 h-4 text-rose-400" />;
    if (s.includes("appointment") || s.includes("booking")) return <Calendar className="w-4 h-4 text-pink-400" />;
    if (s.includes("lead")) return <Info className="w-4 h-4 text-blue-400" />;
    return <MessageSquare className="w-4 h-4 text-zinc-400" />;
  };

  return (
    <header
      className={cn(
        "h-14 shrink-0 flex items-center justify-between px-6",
        "border-b border-zinc-800/80",
        "bg-zinc-950/60 backdrop-blur-lg",
        "sticky top-0 z-20",
      )}
    >
      {/* Page title */}
      <div className="flex flex-col">
        <h1 className="text-sm font-bold text-white leading-none">
          {pageTitle}
        </h1>
        {pageSubtitle && (
          <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">
            {pageSubtitle}
          </p>
        )}
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {/* Search Bar */}
        <button
          className={cn(
            "hidden sm:flex items-center gap-2 h-8 px-3 rounded-lg",
            "text-xs text-zinc-500 border border-zinc-800/80",
            "bg-zinc-950/40 hover:bg-zinc-900/40 hover:text-white",
            "transition-colors cursor-text",
          )}
          aria-label="Open command palette"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search...</span>
          <kbd className="ml-1 flex items-center gap-0.5 text-[10px] opacity-50">
            <Command className="w-3 h-3" />K
          </kbd>
        </button>

        {/* Notifications Popover Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className={cn(
              "relative w-8 h-8 rounded-lg flex items-center justify-center",
              "text-zinc-400 hover:text-white hover:bg-zinc-900/40",
              "transition-colors",
              isOpen && "bg-zinc-900/40 text-white"
            )}
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-80 max-h-96 overflow-hidden border border-zinc-800/80 bg-zinc-950/90 backdrop-blur-xl rounded-xl shadow-2xl flex flex-col z-50"
              >
                <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-indigo-400" />
                    Alerts ({notifications.length})
                  </span>
                  {notifications.length > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[10px] font-semibold text-indigo-400 hover:text-indigo-300 transition"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-zinc-900 max-h-72">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2">
                      <Bell className="w-6 h-6 text-zinc-700" />
                      <span>No unread notifications</span>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="p-3 hover:bg-zinc-900/30 flex items-start justify-between gap-3 group">
                        <div className="flex gap-2">
                          <span className="mt-0.5 p-1 rounded bg-zinc-900 border border-zinc-850 flex items-center justify-center shrink-0">
                            {getNotificationIcon(n.subject)}
                          </span>
                          <div className="space-y-0.5">
                            <span className="text-[11px] font-bold text-white block">
                              {n.subject || "System Notification"}
                            </span>
                            <span className="text-[10px] text-zinc-400 leading-relaxed block">
                              {n.body}
                            </span>
                            <span className="text-[9px] text-zinc-600 block">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => markAsRead(n.id)}
                          className="p-1 rounded bg-zinc-900 hover:bg-indigo-950 hover:text-indigo-400 text-zinc-600 border border-zinc-850 opacity-0 group-hover:opacity-100 transition shrink-0 self-center"
                          title="Mark read"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Custom page actions slot */}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
