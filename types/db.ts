export type PIIType = 'name' | 'phone' | 'email' | 'address';

export interface Lead {
  id: string;
  source: 'meta_dm' | 'web_form' | 'ringcentral' | 'sms' | 'voice_agent';
  raw_payload: Record<string, unknown> | null;
  name_token: string | null;
  phone_token: string | null;
  email_token: string | null;
  message: string | null;
  received_at: string; // ISO timestamptz string
  icp_score: 'hot' | 'warm' | 'cold' | 'unscored' | 'error';
  icp_rationale: string | null;
  icp_confidence: number | null;
  status: 'pending' | 'approved' | 'rejected' | 'opted_out';
  tintwiz_lead_id: string | null;
  replied_at: string | null;
  created_at: string;
}

export interface PIIToken {
  id: string;
  token: string;
  original_value: string;
  entity_type: PIIType;
  created_at: string;
}

export interface FollowUpQueueItem {
  id: string;
  lead_id: string;
  stage: '24h' | '48h' | '72h' | '5day' | 'email';
  channel: 'sms' | 'email';
  scheduled_at: string;
  sent_at: string | null;
  status: 'pending' | 'awaiting_approval' | 'approved' | 'sending' | 'sent' | 'failed' | 'skipped';
  skip_reason: string | null;
  draft_content: string | null;
  approved_content: string | null;
  edit_count: number;
  created_at: string;
}

export interface ReactivationCandidate {
  id: string;
  tintwiz_client_id: string;
  last_job_date: string | null; // date format
  film_type: string | null;
  sq_footage: number | null;
  address: string | null;
  job_notes: string | null;
  phone_token: string | null;
  email_token: string | null;
  company_name: string | null;
  reactivation_score: number;
  signals: Record<string, unknown>[] | null;
  last_contact_attempt: string | null;
  status: 'new' | 'in_progress' | 'converted' | 'suppressed';
  created_at: string;
}

export interface SDRProspect {
  id: string;
  source: 'permits' | 'places' | 'apollo' | 'news' | 'loopnet' | 'mpac' | 'past_client' | 'competitive';
  business_name: string | null;
  address: string | null;
  contact_name_token: string | null;
  contact_phone_token: string | null;
  contact_email_token: string | null;
  contact_title: string | null;
  icp_score: number;
  casl_consent_basis: string | null;
  casl_verified_at: string | null;
  outreach_sequence_step: number;
  status: 'new' | 'sequencing' | 'replied' | 'converted' | 'opted_out';
  signal_text: string | null;
  discovered_at: string;
}

export interface AgentAction {
  id: string;
  agent_id: string;
  action_type: string;
  record_id: string | null;
  record_table: string | null;
  payload_hash: string | null;
  actor: 'agent' | 'adam' | 'josh' | 'technician';
  outcome: string | null;
  error_message: string | null;
  created_at: string;
}

export interface TrainingExample {
  id: string;
  agent_id: string;
  context: Record<string, unknown> | null;
  original_draft: string | null;
  edited_version: string | null;
  approved_by: string | null;
  stage_tag: string | null;
  quality_flag: boolean;
  created_at: string;
}

export interface HealthCheck {
  id: string;
  agent_id: string;
  status: 'active' | 'paused' | 'error';
  last_run_at: string | null;
  error_message: string | null;
  metadata: Record<string, unknown> | null;
  updated_at: string;
}

export interface VoiceCall {
  id: string;
  call_sid: string;
  from_number_token: string | null;
  to_number: string | null;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  state: 'GREETING' | 'SLOT_FILLING' | 'BOOKING' | 'CONFIRMING' | 'FAREWELL';
  slots_filled: Record<string, unknown>;
  transcript: string | null;
  status: 'in_progress' | 'completed' | 'failed';
  booking_confirmed: boolean;
  booking_event_id: string | null;
  booking_time: string | null;
  sms_sent: boolean;
  escalated: boolean;
}

export interface WhitelistItem {
  id: string;
  identifier: string;
  added_by: string | null;
  reason: string | null;
  created_at: string;
}

export interface OptOutRegistryItem {
  id: string;
  identifier_type: string;
  identifier_value: string;
  added_at: string;
  reason: string | null;
}

export interface Payment {
  id: string;
  source: 'stripe' | 'square' | 'quickbooks';
  external_id: string | null;
  amount_cents: number;
  currency: string;
  description: string | null;
  customer_name_token: string | null;
  status: string;
  created_at: string | null;
  received_at: string;
}

export interface Alert {
  id: string;
  type: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  agent_id: string | null;
  auto_resolved: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export interface PromptVersion {
  id: string;
  agent_id: string;
  version: number;
  prompt_text: string;
  deployed_at: string;
  retired_at: string | null;
  edit_rate_at_deploy: number | null;
}

export interface GBPReview {
  id: string;
  gbp_review_id: string | null;
  author_name: string | null;
  star_rating: number | null;
  comment: string | null;
  create_time: string | null;
  draft_reply: string | null;
  approved_reply: string | null;
  replied_at: string | null;
  status: 'pending' | 'drafted' | 'approved' | 'published';
}

export interface JobToday {
  id: string;
  tintwiz_job_id: string | null;
  client_name: string | null;
  client_address: string | null;
  film_type: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  technician_name: string | null;
  technician_email: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  notes: string | null;
  synced_at: string;
}

export interface FeedbackItem {
  id: string;
  category: 'bug' | 'suggestion' | 'draft_quality' | 'question';
  priority: 'high' | 'medium' | 'low';
  description: string;
  screenshot_url: string | null;
  submitted_by: string | null;
  page_url: string | null;
  status: 'pending' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
}
