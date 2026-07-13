-- TABLE 1: leads (unified intake from all 4 channels + voice)
CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text CHECK (source IN ('meta_dm','web_form','ringcentral','sms','voice_agent')) NOT NULL,
  raw_payload jsonb,
  name_token text,
  phone_token text,
  email_token text,
  message text,
  received_at timestamptz DEFAULT now(),
  icp_score text DEFAULT 'unscored' CHECK (icp_score IN ('hot','warm','cold','unscored','error')),
  icp_rationale text,
  icp_confidence int,
  status text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','opted_out')),
  tintwiz_lead_id text,
  replied_at timestamptz,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON leads;
DROP POLICY IF EXISTS "admin_all" ON leads;
DROP POLICY IF EXISTS "sales_rw" ON leads;
CREATE POLICY "service_role_all" ON leads TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "admin_all" ON leads FOR ALL TO authenticated USING (auth.jwt()->>'role' = 'admin');
CREATE POLICY "sales_rw" ON leads FOR ALL TO authenticated USING (auth.jwt()->>'role' = 'sales');

-- TABLE 2: pii_tokens (tokenization map — never expose to LLMs)
CREATE TABLE IF NOT EXISTS pii_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text UNIQUE NOT NULL,
  original_value text NOT NULL,
  entity_type text CHECK (entity_type IN ('name','phone','email','address')) NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE pii_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_only" ON pii_tokens;
CREATE POLICY "service_role_only" ON pii_tokens TO service_role USING (true) WITH CHECK (true);

-- TABLE 3: follow_up_queue (5-stage follow-up cadence)
CREATE TABLE IF NOT EXISTS follow_up_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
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
ALTER TABLE follow_up_queue ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON follow_up_queue;
DROP POLICY IF EXISTS "sales_rw" ON follow_up_queue;
CREATE POLICY "service_role_all" ON follow_up_queue TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_rw" ON follow_up_queue FOR ALL TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- TABLE 4: reactivation_candidates (Wake Up The 500)
CREATE TABLE IF NOT EXISTS reactivation_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tintwiz_client_id text UNIQUE NOT NULL,
  last_job_date date,
  film_type text,
  sq_footage int,
  address text,
  job_notes text,
  phone_token text,
  email_token text,
  company_name text,
  reactivation_score int DEFAULT 0,
  signals jsonb DEFAULT '[]',
  last_contact_attempt timestamptz,
  status text DEFAULT 'new' CHECK (status IN ('new','in_progress','converted','suppressed')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE reactivation_candidates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON reactivation_candidates;
DROP POLICY IF EXISTS "sales_rw" ON reactivation_candidates;
CREATE POLICY "service_role_all" ON reactivation_candidates TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_rw" ON reactivation_candidates FOR ALL TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- TABLE 5: sdr_prospects (AI SDR — 8 sources)
CREATE TABLE IF NOT EXISTS sdr_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text CHECK (source IN ('permits','places','apollo','news','loopnet','mpac','past_client','competitive')) NOT NULL,
  business_name text,
  address text,
  contact_name_token text,
  contact_phone_token text,
  contact_email_token text,
  contact_title text,
  icp_score int DEFAULT 0,
  casl_consent_basis text,
  casl_verified_at timestamptz,
  outreach_sequence_step int DEFAULT 0,
  status text DEFAULT 'new' CHECK (status IN ('new','sequencing','replied','converted','opted_out')),
  signal_text text,
  discovered_at timestamptz DEFAULT now()
);
ALTER TABLE sdr_prospects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON sdr_prospects;
DROP POLICY IF EXISTS "admin_rw" ON sdr_prospects;
CREATE POLICY "service_role_all" ON sdr_prospects TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "admin_rw" ON sdr_prospects FOR ALL TO authenticated USING (auth.jwt()->>'role' = 'admin');

-- TABLE 6: agent_actions (audit log — every agent action logged here)
CREATE TABLE IF NOT EXISTS agent_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id text NOT NULL,
  action_type text NOT NULL,
  record_id uuid,
  record_table text,
  payload_hash text,
  actor text DEFAULT 'agent' CHECK (actor IN ('agent','adam','josh','technician')),
  outcome text,
  error_message text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE agent_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON agent_actions;
DROP POLICY IF EXISTS "admin_read" ON agent_actions;
DROP POLICY IF EXISTS "sales_read" ON agent_actions;
CREATE POLICY "service_role_all" ON agent_actions TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "admin_read" ON agent_actions FOR SELECT TO authenticated USING (auth.jwt()->>'role' = 'admin');
CREATE POLICY "sales_read" ON agent_actions FOR SELECT TO authenticated USING (auth.jwt()->>'role' = 'sales');

-- TABLE 7: training_examples (HITL edits for prompt improvement)
CREATE TABLE IF NOT EXISTS training_examples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id text NOT NULL,
  context jsonb,
  original_draft text,
  edited_version text,
  approved_by text,
  stage_tag text,
  quality_flag boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE training_examples ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON training_examples;
CREATE POLICY "service_role_all" ON training_examples TO service_role USING (true) WITH CHECK (true);

-- TABLE 8: health_checks (per-agent heartbeat)
CREATE TABLE IF NOT EXISTS health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id text UNIQUE NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active','paused','error')),
  last_run_at timestamptz,
  error_message text,
  metadata jsonb,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE health_checks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON health_checks;
DROP POLICY IF EXISTS "all_read" ON health_checks;
CREATE POLICY "service_role_all" ON health_checks TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "all_read" ON health_checks FOR SELECT TO authenticated USING (true);

-- ADDITIONAL TABLES: voice_calls
CREATE TABLE IF NOT EXISTS voice_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  call_sid text UNIQUE NOT NULL,
  from_number_token text,
  to_number text,
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  duration_seconds int,
  state text DEFAULT 'GREETING',
  slots_filled jsonb DEFAULT '{}',
  transcript text,
  status text DEFAULT 'in_progress',
  booking_confirmed boolean DEFAULT false,
  booking_event_id text,
  booking_time timestamptz,
  sms_sent boolean DEFAULT false,
  escalated boolean DEFAULT false
);
ALTER TABLE voice_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON voice_calls TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_read" ON voice_calls FOR SELECT TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- ADDITIONAL TABLES: whitelist
CREATE TABLE IF NOT EXISTS whitelist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text UNIQUE NOT NULL,
  added_by text,
  reason text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE whitelist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON whitelist TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "admin_all" ON whitelist FOR ALL TO authenticated USING (auth.jwt()->>'role' = 'admin');

-- ADDITIONAL TABLES: opt_out_registry
CREATE TABLE IF NOT EXISTS opt_out_registry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_type text NOT NULL,
  identifier_value text NOT NULL,
  added_at timestamptz DEFAULT now(),
  reason text
);
ALTER TABLE opt_out_registry ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON opt_out_registry TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_rw" ON opt_out_registry FOR ALL TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- ADDITIONAL TABLES: payments
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text CHECK (source IN ('stripe','square','quickbooks')) NOT NULL,
  external_id text UNIQUE,
  amount_cents int NOT NULL,
  currency text DEFAULT 'CAD',
  description text,
  customer_name_token text,
  status text NOT NULL,
  created_at timestamptz,
  received_at timestamptz DEFAULT now()
);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON payments TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "admin_read" ON payments FOR SELECT TO authenticated USING (auth.jwt()->>'role' = 'admin');

-- ADDITIONAL TABLES: alerts
CREATE TABLE IF NOT EXISTS alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  severity text CHECK (severity IN ('critical','warning','info')) NOT NULL,
  message text NOT NULL,
  agent_id text,
  auto_resolved boolean DEFAULT false,
  acknowledged_by text,
  acknowledged_at timestamptz,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON alerts TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_rw" ON alerts FOR ALL TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- ADDITIONAL TABLES: prompt_versions
CREATE TABLE IF NOT EXISTS prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id text NOT NULL,
  version int NOT NULL,
  prompt_text text NOT NULL,
  deployed_at timestamptz DEFAULT now(),
  retired_at timestamptz,
  edit_rate_at_deploy float
);
ALTER TABLE prompt_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON prompt_versions TO service_role USING (true) WITH CHECK (true);

-- ADDITIONAL TABLES: gbp_reviews
CREATE TABLE IF NOT EXISTS gbp_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gbp_review_id text UNIQUE,
  author_name text,
  star_rating int,
  comment text,
  create_time timestamptz,
  draft_reply text,
  approved_reply text,
  replied_at timestamptz,
  status text DEFAULT 'pending'
);
ALTER TABLE gbp_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON gbp_reviews TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "sales_rw" ON gbp_reviews FOR ALL TO authenticated USING (auth.jwt()->>'role' IN ('admin','sales'));

-- ADDITIONAL TABLES: jobs_today
CREATE TABLE IF NOT EXISTS jobs_today (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tintwiz_job_id text UNIQUE,
  client_name text,
  client_address text,
  film_type text,
  start_time timestamptz,
  duration_minutes int,
  technician_name text,
  technician_email text,
  status text DEFAULT 'scheduled',
  notes text,
  synced_at timestamptz DEFAULT now()
);
ALTER TABLE jobs_today ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON jobs_today TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "all_read" ON jobs_today FOR SELECT TO authenticated USING (true);

-- ADDITIONAL TABLES: feedback_items
CREATE TABLE IF NOT EXISTS feedback_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text CHECK (category IN ('bug','suggestion','draft_quality','question')) NOT NULL,
  priority text CHECK (priority IN ('high','medium','low')) NOT NULL,
  description text NOT NULL,
  screenshot_url text,
  submitted_by text,
  page_url text,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE feedback_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON feedback_items TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "all_read" ON feedback_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin_all" ON feedback_items FOR ALL TO authenticated USING (auth.jwt()->>'role' = 'admin');
