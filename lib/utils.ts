import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, format, parseISO } from "date-fns";

// ── Tailwind class merger ─────────────────────────────────────
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ── Date / Time helpers ───────────────────────────────────────
export function formatDate(date: string | Date, fmt = "MMM d, yyyy") {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, fmt);
}

export function formatDateTime(date: string | Date) {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "MMM d, yyyy 'at' h:mm a");
}

export function timeAgo(date: string | Date) {
  const d = typeof date === "string" ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

// ── Currency / Number formatting ──────────────────────────────
export function formatCurrency(amount: number, currency = "CAD") {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number) {
  return new Intl.NumberFormat("en-CA").format(num);
}

export function formatPercent(value: number, decimals = 1) {
  return `${value.toFixed(decimals)}%`;
}

// ── Phone number helpers ──────────────────────────────────────
export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    const d = digits.slice(1);
    return `+1 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return phone;
}

// ── String helpers ────────────────────────────────────────────
export function capitalize(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function titleCase(str: string) {
  return str
    .replace(/_/g, " ")
    .split(" ")
    .map(capitalize)
    .join(" ");
}

export function truncate(str: string, maxLength: number) {
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength - 3)}...`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// ── Score tier helpers ────────────────────────────────────────
export function scoreTier(score: number): "hot" | "warm" | "cold" {
  if (score >= 75) return "hot";
  if (score >= 40) return "warm";
  return "cold";
}

export function tierColor(tier: "hot" | "warm" | "cold") {
  const map = {
    hot:  "var(--hot)",
    warm: "var(--warm)",
    cold: "var(--cold)",
  };
  return map[tier];
}

export function tierBgClass(tier: "hot" | "warm" | "cold") {
  const map = {
    hot:  "badge-hot",
    warm: "badge-warm",
    cold: "badge-cold",
  };
  return map[tier];
}

// ── Source display names ──────────────────────────────────────
export const SOURCE_LABELS: Record<string, string> = {
  website_form:  "Website",
  facebook:      "Facebook",
  instagram:     "Instagram",
  sms:           "SMS",
  phone_call:    "Phone Call",
  referral:      "Referral",
  manual:        "Manual",
};

// ── Error handling ────────────────────────────────────────────
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "An unexpected error occurred";
}

// ── Random / ID helpers ───────────────────────────────────────
export function generateId(prefix = "") {
  const id = Math.random().toString(36).slice(2, 10);
  return prefix ? `${prefix}_${id}` : id;
}

// ── Debounce ──────────────────────────────────────────────────
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// ── Sleep ─────────────────────────────────────────────────────
export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));
