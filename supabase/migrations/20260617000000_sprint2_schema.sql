-- Sprint 2 — Database Design Schema Migration
-- Filename: 20260617000000_sprint2_schema.sql

-- ── Drop Conflicting / Outdated Tables ──
-- Using CASCADE to clean up dependent constraints safely
DROP TABLE IF EXISTS public.leads CASCADE;
DROP TABLE IF EXISTS public.voice_calls CASCADE;
DROP TABLE IF EXISTS public.agent_actions CASCADE;
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.alerts CASCADE;
DROP TABLE IF EXISTS public.gbp_reviews CASCADE;
DROP TABLE IF EXISTS public.jobs_today CASCADE;
DROP TABLE IF EXISTS public.feedback_items CASCADE;
DROP TABLE IF EXISTS public.follow_up_queue CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- ── 1. Create public.users profile table ──
CREATE TABLE public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL CHECK (role IN ('admin', 'manager', 'sales_rep', 'installer')) DEFAULT 'sales_rep',
  avatar_url text,
  phone text,
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 2. Create public.campaigns table ──
CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('sms', 'email', 'facebook', 'instagram', 'mixed')),
  status text NOT NULL CHECK (status IN ('draft', 'active', 'paused', 'completed')) DEFAULT 'draft',
  start_date timestamptz,
  end_date timestamptz,
  budget numeric DEFAULT 0,
  spend numeric DEFAULT 0,
  leads_generated int NOT NULL DEFAULT 0,
  appointments_booked int NOT NULL DEFAULT 0,
  revenue_attributed numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 3. Create public.leads table (aligned with type Lead) ──
CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text,
  phone text,
  name_token text,
  phone_token text,
  email_token text,
  source text NOT NULL CHECK (source IN ('website_form', 'facebook', 'instagram', 'sms', 'phone_call', 'referral', 'manual', 'meta_dm', 'web_form', 'ringcentral', 'voice_agent')),
  source_campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  vehicle_type text CHECK (vehicle_type IN ('sedan', 'suv', 'truck', 'van', 'commercial_fleet', 'other')),
  vehicle_year int,
  vehicle_make text,
  vehicle_model text,
  film_type text CHECK (film_type IN ('ceramic_tint', 'standard_tint', 'ppf', 'ceramic_coating', 'wrap', 'other')),
  zip_code text,
  city text,
  province text,
  urgency text CHECK (urgency IN ('asap', 'within_week', 'within_month', 'no_rush')),
  is_commercial boolean NOT NULL DEFAULT false,
  budget_min numeric DEFAULT 0,
  budget_max numeric DEFAULT 0,
  score numeric,
  tier text CHECK (tier IN ('hot', 'warm', 'cold')),
  score_reasoning text,
  scored_at timestamptz,
  status text NOT NULL CHECK (status IN ('new', 'contacted', 'qualified', 'appointment_set', 'appointment_complete', 'quoted', 'won', 'lost', 'unresponsive', 'pending', 'approved', 'rejected', 'opted_out')) DEFAULT 'new',
  assigned_to uuid REFERENCES public.users(id) ON DELETE SET NULL,
  tintwiz_customer_id text,
  raw_payload jsonb DEFAULT '{}',
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── Recreate public.follow_up_queue table linked to new leads table ──
CREATE TABLE public.follow_up_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  stage text CHECK (stage IN ('24h','48h','72h','5day','email')) NOT NULL,
  channel text CHECK (channel IN ('sms','email')) NOT NULL,
  scheduled_at timestamptz NOT NULL,
  sent_at timestamptz,
  status text DEFAULT 'pending' CHECK (status IN ('pending','awaiting_approval','approved','sending','sent','failed','skipped')),
  skip_reason text,
  draft_content text,
  approved_content text,
  edit_count int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- ── 4. Create public.lead_scores table ──
CREATE TABLE public.lead_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  score numeric NOT NULL,
  tier text NOT NULL CHECK (tier IN ('hot', 'warm', 'cold')),
  reasoning text NOT NULL,
  recommended_action text NOT NULL,
  scored_by text NOT NULL CHECK (scored_by IN ('claude', 'openai', 'manual')),
  inputs jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- ── 5. Create public.customers table ──
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  lead_id uuid UNIQUE REFERENCES public.leads(id) ON DELETE SET NULL,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text,
  phone text,
  tintwiz_customer_id text UNIQUE,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 6. Create public.timeline_events table ──
CREATE TABLE public.timeline_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'lead_created', 'lead_scored', 'lead_assigned', 'sms_sent', 'sms_received',
    'email_sent', 'call_initiated', 'call_received', 'call_completed',
    'appointment_created', 'appointment_confirmed', 'appointment_cancelled',
    'appointment_completed', 'estimate_sent', 'job_started', 'job_completed',
    'payment_received', 'tintwiz_sync', 'ai_action', 'human_override', 'note_added'
  )),
  title text NOT NULL,
  description text,
  metadata jsonb DEFAULT '{}',
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('ai', 'human', 'system')),
  created_at timestamptz DEFAULT now()
);

-- ── 7. Create public.appointments table ──
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES public.users(id) ON DELETE SET NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  duration_minutes int NOT NULL DEFAULT 0,
  service_type text NOT NULL CHECK (service_type IN ('ceramic_tint', 'standard_tint', 'ppf', 'ceramic_coating', 'wrap', 'other')),
  notes text,
  location text,
  status text NOT NULL CHECK (status IN ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')) DEFAULT 'scheduled',
  google_event_id text,
  outlook_event_id text,
  tintwiz_job_id text,
  reminder_sent_24h boolean NOT NULL DEFAULT false,
  reminder_sent_1h boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 8. Create public.calls table ──
CREATE TABLE public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  twilio_call_sid text UNIQUE NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  from_number text NOT NULL,
  to_number text NOT NULL,
  status text NOT NULL CHECK (status IN ('initiated', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer', 'transferred')),
  duration_seconds int,
  recording_url text,
  transcript text,
  ai_summary text,
  transferred_to uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 9. Create public.messages table ──
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'whatsapp')),
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  "from" text NOT NULL,
  "to" text NOT NULL,
  body text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')) DEFAULT 'pending',
  twilio_sid text UNIQUE,
  ai_drafted boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  sent_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ── 10. Create public.approval_queue table ──
CREATE TABLE public.approval_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  type text NOT NULL CHECK (type IN ('sms_draft', 'email_draft', 'quote', 'lead_response', 'ai_action', 'appointment_booking')),
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  title text NOT NULL,
  ai_content text NOT NULL,
  edited_content text,
  final_content text,
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'edited')) DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  metadata jsonb DEFAULT '{}',
  expires_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ── 11. Create public.tintwiz_jobs table ──
CREATE TABLE public.tintwiz_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  tintwiz_job_id text UNIQUE NOT NULL,
  tintwiz_customer_id text NOT NULL,
  status text NOT NULL,
  estimate_total numeric DEFAULT 0,
  invoice_total numeric DEFAULT 0,
  job_date date,
  last_synced_at timestamptz DEFAULT now(),
  sync_status text NOT NULL CHECK (sync_status IN ('pending', 'synced', 'failed', 'skipped')) DEFAULT 'pending',
  raw_data jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── 12. Create public.notifications table ──
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  user_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'push', 'in_app')),
  subject text,
  body text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'read')) DEFAULT 'pending',
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ── 13. Create public.analytics_events table ──
CREATE TABLE public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  event_name text NOT NULL,
  event_category text NOT NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- ── 14. Create public.audit_logs table ──
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('user', 'system', 'agent')),
  action text NOT NULL,
  target_table text NOT NULL,
  target_id uuid,
  old_value jsonb DEFAULT '{}',
  new_value jsonb DEFAULT '{}',
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);


-- ── 15. Helper Trigger Functions ──

-- Automatic updated_at timestamp update trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER trigger_update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_appointments_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_calls_updated_at BEFORE UPDATE ON public.calls FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trigger_update_tintwiz_jobs_updated_at BEFORE UPDATE ON public.tintwiz_jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- User synchronization trigger function (from auth.users to public.users)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role, avatar_url, phone, tenant_id, is_active)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', ''),
    COALESCE(new.raw_user_meta_data->>'role', 'sales_rep'),
    COALESCE(new.raw_user_meta_data->>'avatar_url', ''),
    new.phone,
    COALESCE((new.raw_user_meta_data->>'tenant_id')::uuid, '00000000-0000-0000-0000-000000000000'),
    true
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create sync trigger
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ── 16. Enable Row Level Security (RLS) ──
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tintwiz_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;


-- ── 17. Security Definitions & RLS Policies ──

-- SECURITY DEFINER function to verify roles from public.users table safely bypassing RLS recursion
CREATE OR REPLACE FUNCTION public.check_user_role(allowed_roles text[])
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = ANY(allowed_roles) AND is_active = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Users table policies
CREATE POLICY "service_role_all" ON public.users TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "users_select_own" ON public.users FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "users_update_own" ON public.users FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "users_admin_manager_all" ON public.users FOR ALL TO authenticated USING (check_user_role(ARRAY['admin', 'manager']));

-- Campaigns table policies
CREATE POLICY "service_role_all" ON public.campaigns TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "campaigns_sales_read" ON public.campaigns FOR SELECT TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));
CREATE POLICY "campaigns_admin_manager_all" ON public.campaigns FOR ALL TO authenticated USING (check_user_role(ARRAY['admin', 'manager']));

-- Leads table policies
CREATE POLICY "service_role_all" ON public.leads TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "leads_sales_all" ON public.leads FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Follow-up queue policies
CREATE POLICY "service_role_all" ON public.follow_up_queue TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "follow_up_sales_all" ON public.follow_up_queue FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Lead Scores table policies
CREATE POLICY "service_role_all" ON public.lead_scores TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "lead_scores_read" ON public.lead_scores FOR SELECT TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));
CREATE POLICY "lead_scores_write" ON public.lead_scores FOR INSERT TO authenticated WITH CHECK (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Customers table policies
CREATE POLICY "service_role_all" ON public.customers TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "customers_sales_all" ON public.customers FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Timeline events policies
CREATE POLICY "service_role_all" ON public.timeline_events TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "timeline_events_sales_all" ON public.timeline_events FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Appointments table policies
CREATE POLICY "service_role_all" ON public.appointments TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "appointments_sales_all" ON public.appointments FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));
CREATE POLICY "appointments_installer_select" ON public.appointments FOR SELECT TO authenticated USING (check_user_role(ARRAY['installer']) AND assigned_to = auth.uid());
CREATE POLICY "appointments_installer_update" ON public.appointments FOR UPDATE TO authenticated USING (check_user_role(ARRAY['installer']) AND assigned_to = auth.uid()) WITH CHECK (check_user_role(ARRAY['installer']) AND assigned_to = auth.uid());

-- Calls table policies
CREATE POLICY "service_role_all" ON public.calls TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "calls_sales_all" ON public.calls FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Messages table policies
CREATE POLICY "service_role_all" ON public.messages TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "messages_sales_all" ON public.messages FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Approval queue table policies
CREATE POLICY "service_role_all" ON public.approval_queue TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "approval_queue_sales_all" ON public.approval_queue FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Tintwiz Jobs table policies
CREATE POLICY "service_role_all" ON public.tintwiz_jobs TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "tintwiz_jobs_sales_all" ON public.tintwiz_jobs FOR ALL TO authenticated USING (check_user_role(ARRAY['sales_rep', 'admin', 'manager']));

-- Notifications table policies
CREATE POLICY "service_role_all" ON public.notifications TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Analytics Events table policies
CREATE POLICY "service_role_all" ON public.analytics_events TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "analytics_events_admin_manager" ON public.analytics_events FOR ALL TO authenticated USING (check_user_role(ARRAY['admin', 'manager']));

-- Audit Logs table policies
CREATE POLICY "service_role_all" ON public.audit_logs TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "audit_logs_admin" ON public.audit_logs FOR SELECT TO authenticated USING (check_user_role(ARRAY['admin']));


-- ── 18. Indexing for Query Performance ──
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON public.users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_id ON public.leads(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON public.leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_source_campaign_id ON public.leads(source_campaign_id);
CREATE INDEX IF NOT EXISTS idx_lead_scores_lead_id ON public.lead_scores(lead_id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_id ON public.customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_lead_id ON public.customers(lead_id);
CREATE INDEX IF NOT EXISTS idx_timeline_events_lead_id ON public.timeline_events(lead_id);
CREATE INDEX IF NOT EXISTS idx_timeline_events_customer_id ON public.timeline_events(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_tenant_id ON public.appointments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_appointments_lead_id ON public.appointments(lead_id);
CREATE INDEX IF NOT EXISTS idx_appointments_customer_id ON public.appointments(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_assigned_to ON public.appointments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_calls_tenant_id ON public.calls(tenant_id);
CREATE INDEX IF NOT EXISTS idx_calls_lead_id ON public.calls(lead_id);
CREATE INDEX IF NOT EXISTS idx_messages_tenant_id ON public.messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_messages_lead_id ON public.messages(lead_id);
CREATE INDEX IF NOT EXISTS idx_approval_queue_tenant_id ON public.approval_queue(tenant_id);
CREATE INDEX IF NOT EXISTS idx_approval_queue_lead_id ON public.approval_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_tintwiz_jobs_tenant_id ON public.tintwiz_jobs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tintwiz_jobs_lead_id ON public.tintwiz_jobs(lead_id);
CREATE INDEX IF NOT EXISTS idx_tintwiz_jobs_customer_id ON public.tintwiz_jobs(customer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_tenant_id ON public.notifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_tenant_id ON public.analytics_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_id ON public.audit_logs(tenant_id);
