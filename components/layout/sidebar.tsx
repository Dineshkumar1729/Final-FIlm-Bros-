"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS } from "@/lib/navigation";
import { Zap, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

interface SidebarProps {
  pendingApprovals?: number;
  hotLeads?: number;
}

export function Sidebar({ pendingApprovals = 0, hotLeads = 0 }: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const badgeCounts: Record<string, number> = {
    "/approvals": pendingApprovals,
    "/leads": hotLeads,
  };

  return (
    <aside
      className={cn(
        "relative flex flex-col h-screen border-r border-[--sidebar-border]",
        "bg-[--sidebar] transition-all duration-300 ease-out shrink-0",
        collapsed ? "w-16" : "w-60",
      )}
    >
      {/* ── Logo ────────────────────────────────────────────── */}
      <div
        className={cn(
          "flex items-center gap-3 px-4 py-5 border-b border-[--sidebar-border]",
          collapsed && "justify-center px-0",
        )}
      >
        <div className="relative shrink-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "var(--brand-gradient)" }}
          >
            <Zap className="w-4 h-4 text-white" />
          </div>
          {/* Status indicator */}
          <span className="status-dot online absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 ring-2 ring-[--sidebar]" />
        </div>

        {!collapsed && (
          <div className="min-w-0 animate-fade-in">
            <p className="text-sm font-black tracking-tight leading-none text-white">
              Film Bros
            </p>
            <p className="text-[10px] text-[--muted-foreground] mt-0.5 font-medium">
              Command Center
            </p>
          </div>
        )}
      </div>

      {/* ── Navigation ──────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {NAV_SECTIONS.map((section, si) => (
          <div key={si} className="space-y-0.5">
            {section.title && !collapsed && (
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[--muted-foreground]">
                {section.title}
              </p>
            )}

            {section.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              const count = badgeCounts[item.href] || 0;
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "nav-item group",
                    isActive && "active",
                    collapsed && "justify-center px-0 py-2.5",
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon
                    className={cn(
                      "nav-icon w-4.5 h-4.5 shrink-0 transition-colors",
                      isActive
                        ? "text-[--brand]"
                        : "text-[--muted-foreground] group-hover:text-white",
                    )}
                    size={18}
                  />

                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate text-sm">
                        {item.label}
                      </span>
                      {count > 0 && (
                        <span
                          className={cn(
                            "min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center",
                            item.badgeColor === "hot"
                              ? "bg-[--hot-dim] text-[--hot]"
                              : "bg-[--brand-dim] text-[--brand]",
                          )}
                        >
                          {count > 99 ? "99+" : count}
                        </span>
                      )}
                    </>
                  )}

                  {/* Collapsed badge dot */}
                  {collapsed && count > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[--hot]" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── Collapse Toggle ──────────────────────────────────── */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={cn(
          "absolute -right-3 top-20 z-10",
          "w-6 h-6 rounded-full border border-[--sidebar-border]",
          "bg-[--sidebar] flex items-center justify-center",
          "text-[--muted-foreground] hover:text-white hover:bg-[--surface-3]",
          "transition-all duration-150",
        )}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" />
        ) : (
          <ChevronLeft className="w-3 h-3" />
        )}
      </button>

      {/* ── User profile footer ──────────────────────────────── */}
      {!collapsed && (
        <div className="border-t border-[--sidebar-border] p-3">
          <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/5 cursor-pointer transition-colors">
            <div className="w-7 h-7 rounded-full bg-gradient-brand flex items-center justify-center shrink-0 text-xs font-bold text-white">
              FB
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                Film Bros Admin
              </p>
              <p className="text-[10px] text-[--muted-foreground] truncate">
                admin@filmbros.ca
              </p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
