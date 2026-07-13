// ============================================================
// Film Bros Command Center — Core Type Definitions
// ============================================================

// ── Roles & Permissions ───────────────────────────────────────
export type UserRole = "admin" | "manager" | "sales_rep" | "installer";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
  phone?: string;
  tenant_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ── Lead Types ────────────────────────────────────────────────
export type LeadSource =
  | "website_form"
  | "facebook"
  | "instagram"
  | "sms"
  | "phone_call"
  | "referral"
  | "manual";

export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "appointment_set"
  | "appointment_complete"
  | "quoted"
  | "won"
  | "lost"
  | "unresponsive";

export type LeadTier = "hot" | "warm" | "cold";

export type VehicleType =
  | "sedan"
  | "suv"
  | "truck"
  | "van"
  | "commercial_fleet"
  | "other";

export type FilmType =
  | "ceramic_tint"
  | "standard_tint"
  | "ppf"
  | "ceramic_coating"
  | "wrap"
  | "other";

export interface Lead {
  id: string;
  tenant_id: string;
  // Contact
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  // Source
  source: LeadSource;
  source_campaign_id?: string;
  // Vehicle / Job
  vehicle_type?: VehicleType;
  vehicle_year?: number;
  vehicle_make?: string;
  vehicle_model?: string;
  film_type?: FilmType;
  // Location
  zip_code?: string;
  city?: string;
  province?: string;
  // Intent signals
  urgency?: "asap" | "within_week" | "within_month" | "no_rush";
  is_commercial: boolean;
  budget_min?: number;
  budget_max?: number;
  // AI Scoring
  score?: number;
  tier?: LeadTier;
  score_reasoning?: string;
  scored_at?: string;
  // Status
  status: LeadStatus;
  assigned_to?: string; // User ID
  // TintWiz
  tintwiz_customer_id?: string;
  // Tokens
  name_token?: string;
  phone_token?: string;
  email_token?: string;
  // Meta
  raw_payload?: Record<string, unknown>;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface LeadScore {
  id: string;
  lead_id: string;
  score: number;
  tier: LeadTier;
  reasoning: string;
  recommended_action: string;
  scored_by: "claude" | "openai" | "manual";
  inputs: Record<string, unknown>;
  created_at: string;
}

// ── Timeline Events ───────────────────────────────────────────
export type TimelineEventType =
  | "lead_created"
  | "lead_scored"
  | "lead_assigned"
  | "sms_sent"
  | "sms_received"
  | "email_sent"
  | "call_initiated"
  | "call_received"
  | "call_completed"
  | "appointment_created"
  | "appointment_confirmed"
  | "appointment_cancelled"
  | "appointment_completed"
  | "estimate_sent"
  | "job_started"
  | "job_completed"
  | "payment_received"
  | "tintwiz_sync"
  | "ai_action"
  | "human_override"
  | "note_added";

export interface TimelineEvent {
  id: string;
  lead_id: string;
  customer_id?: string;
  event_type: TimelineEventType;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
  actor_id?: string;    // User who triggered (null = AI)
  actor_type: "ai" | "human" | "system";
  created_at: string;
}

// ── Appointments ──────────────────────────────────────────────
export type AppointmentStatus =
  | "scheduled"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export interface Appointment {
  id: string;
  tenant_id: string;
  lead_id: string;
  customer_id?: string;
  assigned_to?: string;
  // Scheduling
  start_time: string;
  end_time: string;
  duration_minutes: number;
  // Details
  service_type: FilmType;
  notes?: string;
  location?: string;
  // Status
  status: AppointmentStatus;
  // Integrations
  google_event_id?: string;
  outlook_event_id?: string;
  tintwiz_job_id?: string;
  // Reminders
  reminder_sent_24h: boolean;
  reminder_sent_1h: boolean;
  created_at: string;
  updated_at: string;
}

// ── Calls ─────────────────────────────────────────────────────
export type CallDirection = "inbound" | "outbound";
export type CallStatus =
  | "initiated"
  | "ringing"
  | "in_progress"
  | "completed"
  | "failed"
  | "no_answer"
  | "transferred";

export interface Call {
  id: string;
  tenant_id: string;
  lead_id?: string;
  twilio_call_sid: string;
  direction: CallDirection;
  from_number: string;
  to_number: string;
  status: CallStatus;
  duration_seconds?: number;
  recording_url?: string;
  transcript?: string;
  ai_summary?: string;
  transferred_to?: string;
  created_at: string;
  updated_at: string;
}

// ── Messages ──────────────────────────────────────────────────
export type MessageChannel = "sms" | "email" | "whatsapp";
export type MessageDirection = "inbound" | "outbound";
export type MessageStatus = "pending" | "sent" | "delivered" | "failed" | "read";

export interface Message {
  id: string;
  tenant_id: string;
  lead_id?: string;
  channel: MessageChannel;
  direction: MessageDirection;
  from: string;
  to: string;
  body: string;
  status: MessageStatus;
  twilio_sid?: string;
  ai_drafted: boolean;
  approved_by?: string;
  sent_at?: string;
  created_at: string;
}

// ── Approval Queue ────────────────────────────────────────────
export type ApprovalItemType =
  | "sms_draft"
  | "email_draft"
  | "quote"
  | "lead_response"
  | "ai_action"
  | "appointment_booking";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "edited";

export interface ApprovalItem {
  id: string;
  tenant_id: string;
  type: ApprovalItemType;
  lead_id?: string;
  title: string;
  ai_content: string;
  edited_content?: string;
  final_content?: string;
  status: ApprovalStatus;
  reviewed_by?: string;
  reviewed_at?: string;
  rejection_reason?: string;
  metadata?: Record<string, unknown>;
  expires_at?: string;
  created_at: string;
}

// ── TintWiz ───────────────────────────────────────────────────
export type TintWizSyncStatus = "pending" | "synced" | "failed" | "skipped";

export interface TintWizJob {
  id: string;
  tenant_id: string;
  lead_id?: string;
  customer_id?: string;
  tintwiz_job_id: string;
  tintwiz_customer_id: string;
  status: string;
  estimate_total?: number;
  invoice_total?: number;
  job_date?: string;
  last_synced_at: string;
  sync_status: TintWizSyncStatus;
  raw_data?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ── Analytics ─────────────────────────────────────────────────
export interface AnalyticsKPIs {
  leads_today: number;
  leads_this_week: number;
  leads_this_month: number;
  hot_leads: number;
  warm_leads: number;
  cold_leads: number;
  appointments_today: number;
  appointments_this_week: number;
  conversion_rate: number;      // leads → appointments
  close_rate: number;           // appointments → jobs
  revenue_this_month: number;
  revenue_pipeline: number;
  avg_lead_score: number;
  ai_actions_today: number;
  calls_today: number;
  call_answer_rate: number;
  sms_sent_today: number;
}

export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface LeadSourceBreakdown {
  source: LeadSource;
  count: number;
  percentage: number;
}

// ── Notifications ─────────────────────────────────────────────
export type NotificationChannel = "sms" | "email" | "push" | "in_app";
export type NotificationStatus = "pending" | "sent" | "failed" | "read";

export interface Notification {
  id: string;
  tenant_id: string;
  user_id?: string;
  lead_id?: string;
  channel: NotificationChannel;
  subject?: string;
  body: string;
  status: NotificationStatus;
  sent_at?: string;
  read_at?: string;
  created_at: string;
}

// ── Campaigns ─────────────────────────────────────────────────
export type CampaignStatus = "draft" | "active" | "paused" | "completed";
export type CampaignType = "sms" | "email" | "facebook" | "instagram" | "mixed";

export interface Campaign {
  id: string;
  tenant_id: string;
  name: string;
  type: CampaignType;
  status: CampaignStatus;
  start_date?: string;
  end_date?: string;
  budget?: number;
  spend?: number;
  leads_generated: number;
  appointments_booked: number;
  revenue_attributed: number;
  created_at: string;
  updated_at: string;
}

// ── API Responses ─────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

// ── Utility Types ─────────────────────────────────────────────
export type SortDirection = "asc" | "desc";

export interface FilterOptions {
  search?: string;
  status?: string[];
  source?: LeadSource[];
  tier?: LeadTier[];
  assigned_to?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
  sort_by?: string;
  sort_direction?: SortDirection;
}
