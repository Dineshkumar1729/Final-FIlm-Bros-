import {
  LayoutDashboard,
  Users,
  Calendar,
  Phone,
  UserCheck,
  BarChart3,
  Megaphone,
  Mic,
  ClipboardCheck,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  badgeColor?: "brand" | "hot" | "warm" | "success" | "danger";
  allowedRoles?: UserRole[];   // undefined = all roles
  subItems?: NavItem[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Lead Operations",
    items: [
      {
        label: "Leads",
        href: "/leads",
        icon: Users,
        badgeColor: "hot",
      },
      {
        label: "Appointments",
        href: "/appointments",
        icon: Calendar,
      },
      {
        label: "Calls",
        href: "/calls",
        icon: Phone,
      },
      {
        label: "Customers",
        href: "/customers",
        icon: UserCheck,
      },
    ],
  },
  {
    title: "Intelligence",
    items: [
      {
        label: "Analytics",
        href: "/analytics",
        icon: BarChart3,
        allowedRoles: ["admin", "manager"],
      },
      {
        label: "Campaigns",
        href: "/campaigns",
        icon: Megaphone,
        allowedRoles: ["admin", "manager"],
      },
    ],
  },
  {
    title: "AI Systems",
    items: [
      {
        label: "Voice AI",
        href: "/voice",
        icon: Mic,
        allowedRoles: ["admin", "manager"],
      },
      {
        label: "Approvals",
        href: "/approvals",
        icon: ClipboardCheck,
        badgeColor: "hot",
        allowedRoles: ["admin", "manager"],
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        allowedRoles: ["admin"],
      },
    ],
  },
];
