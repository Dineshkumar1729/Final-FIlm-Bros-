-- Sprint 2 — Database Seeding Script
-- Filename: seed.sql

-- ════════════════════════════════════════════════════════════════════
-- STEP 1: CREATE USERS VIA SUPABASE DASHBOARD (Do this FIRST!)
-- ════════════════════════════════════════════════════════════════════
-- Go to: Supabase Dashboard → Authentication → Users → "Add user"
-- Create these 4 users with "Auto Confirm User" CHECKED:
--
--   Email: admin@filmbros.com      | Password: FilmBros2024!
--   User Metadata: {"full_name": "Admin User", "role": "admin"}
--
--   Email: manager@filmbros.com    | Password: FilmBros2024!
--   User Metadata: {"full_name": "Manager User", "role": "manager"}
--
--   Email: sales@filmbros.com      | Password: FilmBros2024!
--   User Metadata: {"full_name": "Sales Rep User", "role": "sales_rep"}
--
--   Email: installer@filmbros.com  | Password: FilmBros2024!
--   User Metadata: {"full_name": "Installer User", "role": "installer"}
--
-- THEN run this SQL below to seed the rest of the data.
-- ════════════════════════════════════════════════════════════════════

-- Sync public.users from auth.users (populates profiles for Dashboard-created accounts)
INSERT INTO public.users (id, email, full_name, role, avatar_url, phone, tenant_id, is_active)
SELECT
  au.id,
  au.email,
  au.raw_user_meta_data->>'full_name',
  au.raw_user_meta_data->>'role',
  'https://api.dicebear.com/7.x/adventurer/svg?seed=' || COALESCE(au.raw_user_meta_data->>'full_name', 'User'),
  NULL,
  'e128f688-9cbe-4244-91de-7e428a772413',
  true
FROM auth.users au
WHERE au.email IN ('admin@filmbros.com', 'manager@filmbros.com', 'sales@filmbros.com', 'installer@filmbros.com')
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Campaigns ──
INSERT INTO public.campaigns (id, tenant_id, name, type, status, start_date, end_date, budget, spend, leads_generated, appointments_booked, revenue_attributed)
VALUES
  ('c0000000-0000-0000-0000-000000000001', 'e128f688-9cbe-4244-91de-7e428a772413', 'Summer Ceramic Special', 'sms', 'active', now() - interval '30 days', now() + interval '30 days', 500, 320, 24, 8, 4800),
  ('c0000000-0000-0000-0000-000000000002', 'e128f688-9cbe-4244-91de-7e428a772413', 'Meta Lead Gen June', 'facebook', 'active', now() - interval '15 days', now() + interval '15 days', 1000, 450, 42, 12, 9200)
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Leads ──
-- Note: UUIDs must only use hex chars (0-9, a-f). Prefix '10' replaces invalid 'l0'.
INSERT INTO public.leads (id, tenant_id, first_name, last_name, email, phone, source, source_campaign_id, vehicle_type, vehicle_year, vehicle_make, vehicle_model, film_type, zip_code, city, province, urgency, is_commercial, budget_min, budget_max, score, tier, score_reasoning, scored_at, status, assigned_to, tintwiz_customer_id, raw_payload, notes)
VALUES
  (
    '10000000-0000-0000-0000-000000000001',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'John', 'Doe',
    'john.doe@example.com', '+15552345678',
    'website_form',
    'c0000000-0000-0000-0000-000000000002',
    'suv', 2024, 'Tesla', 'Model Y',
    'ceramic_tint', 'M5V 2N8', 'Toronto', 'ON',
    'asap', false, 400, 600,
    88, 'hot',
    'High value premium vehicle (Tesla Model Y 2024), ceramic tint requested, intent signals ASAP urgency, within service coverage area.',
    now() - interval '2 hours',
    'appointment_set',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'),
    'tw_cust_123',
    '{"form_name": "quote_request", "utm_source": "facebook"}',
    'Customer wants standard 35% ceramic shade all around, heat rejection priority.'
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'Jane', 'Smith',
    'jane.smith@example.com', '+15553456789',
    'instagram',
    'c0000000-0000-0000-0000-000000000002',
    'sedan', 2023, 'Porsche', '911 Carrera',
    'ppf', 'M4Y 1H3', 'Toronto', 'ON',
    'within_week', false, 1500, 2500,
    95, 'hot',
    'Exotic high-performance vehicle (Porsche 911), requesting Paint Protection Film (PPF) front clip wrapper, matching high budget threshold.',
    now() - interval '4 hours',
    'new',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'),
    NULL,
    '{"instagram_handle": "janes911"}',
    'Interested in full front track package protection.'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'Robert', 'Johnson',
    'robert.j@example.com', '+15554567890',
    'sms',
    NULL,
    'sedan', 2018, 'Honda', 'Civic',
    'standard_tint', 'M6G 1C9', 'Toronto', 'ON',
    'within_month', false, 200, 300,
    52, 'warm',
    'Standard consumer vehicle (Honda Civic 2018), standard tint service type, no rush urgency, low budget.',
    now() - interval '1 day',
    'contacted',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'),
    NULL,
    '{"message_body": "Hey what is the cost for tinting my 2018 Civic?"}',
    'Pricing sent, waiting for customer decision on appointment date.'
  ),
  (
    '10000000-0000-0000-0000-000000000004',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'Alice', 'Williams',
    'info@williamslogistics.com', '+15555678901',
    'phone_call',
    NULL,
    'commercial_fleet', 2024, 'Ford', 'Transit 250',
    'ceramic_tint', 'L4W 2T3', 'Mississauga', 'ON',
    'within_week', true, 2000, 4000,
    91, 'hot',
    'Commercial fleet client (5 Ford Transit vans), ceramic tint for solar heat protection, short timeline. Substantial revenue potential.',
    now() - interval '2 days',
    'qualified',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'),
    NULL,
    '{"call_sid": "CA111111111111111111"}',
    'Sent wholesale proposal, follows up on Wednesday morning.'
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Lead Scores ──
-- Note: Prefix '50' replaces invalid 's0'.
INSERT INTO public.lead_scores (id, lead_id, score, tier, reasoning, recommended_action, scored_by, inputs)
VALUES
  (
    '50000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    88, 'hot',
    'High value premium vehicle (Tesla Model Y 2024), ceramic tint requested, intent signals ASAP urgency, within service coverage area.',
    'Book appointment immediately. Send standard scheduling link via SMS.',
    'claude',
    '{"vehicle_type": "suv", "vehicle_make": "Tesla", "vehicle_model": "Model Y", "vehicle_year": 2024, "film_type": "ceramic_tint", "urgency": "asap"}'
  ),
  (
    '50000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000002',
    95, 'hot',
    'Exotic high-performance vehicle (Porsche 911), requesting Paint Protection Film (PPF) front clip wrapper, matching high budget threshold.',
    'Urgent outbound call to consult on coverage options. Prep front track package draft.',
    'claude',
    '{"vehicle_type": "sedan", "vehicle_make": "Porsche", "vehicle_model": "911 Carrera", "vehicle_year": 2023, "film_type": "ppf", "urgency": "within_week"}'
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Customers ──
-- Note: Prefix 'f0' replaces invalid 'u0'.
INSERT INTO public.customers (id, tenant_id, lead_id, first_name, last_name, email, phone, tintwiz_customer_id, notes)
VALUES
  (
    'f0000000-0000-0000-0000-000000000001',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000001',
    'John', 'Doe',
    'john.doe@example.com', '+15552345678',
    'tw_cust_123',
    'Customer profile initialized from leads. First-time client, Tesla owner.'
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Appointments ──
INSERT INTO public.appointments (id, tenant_id, lead_id, customer_id, assigned_to, start_time, end_time, duration_minutes, service_type, notes, location, status, google_event_id, outlook_event_id, tintwiz_job_id, reminder_sent_24h, reminder_sent_1h)
VALUES
  (
    'a0000000-0000-0000-0000-000000000001',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000001',
    'f0000000-0000-0000-0000-000000000001',
    (SELECT id FROM auth.users WHERE email = 'installer@filmbros.com'), -- installer
    now() + interval '3 days' + interval '9 hours',
    now() + interval '3 days' + interval '11 hours',
    120,
    'ceramic_tint',
    'Tesla Model Y full Ceramic 35% side/rear + 70% windshield. Assign to bay 2.',
    'Toronto Shop - Bay 2',
    'scheduled',
    'gcal_tesla_123',
    NULL,
    'tw_job_987',
    false,
    false
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Calls ──
INSERT INTO public.calls (id, tenant_id, lead_id, twilio_call_sid, direction, from_number, to_number, status, duration_seconds, recording_url, transcript, ai_summary, transferred_to)
VALUES
  (
    'ca000000-0000-0000-0000-000000000001',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000001',
    'CA11111111111111111111111111111111',
    'inbound',
    '+15552345678',
    '+15550009999',
    'completed',
    142,
    'https://api.twilio.com/recordings/tesla_tint_call.mp3',
    'Agent: Hello, Film Bros Toronto. How can I help you? Caller: Hi, I wanted to get a quote for window tinting on my 2024 Tesla Model Y. Agent: Sure, we have ceramic options which block 95% heat or standard carbon. I highly recommend ceramic for Tesla. John: Great, let us book that.',
    'Customer John Doe called requesting a quote for a 2024 Tesla Model Y. Discussed Ceramic vs Carbon. Confirmed booking interest, client requested ASAP booking.',
    NULL
  ),
  (
    'ca000000-0000-0000-0000-000000000002',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000004',
    'CA22222222222222222222222222222222',
    'inbound',
    '+15555678901',
    '+15550009999',
    'completed',
    310,
    NULL,
    'Caller: Hi, I represent Williams Logistics. We just picked up 5 Transit vans and we need the front side windows and windshield visor tinted for driver comfort. Do you offer commercial discounts? Agent: Yes, we do offer fleet incentives...',
    'Commercial inquiry from Alice Williams at Williams Logistics regarding tinting 5 Ford Transit vans. Agent discussed commercial volume pricing and sent proposal.',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com')
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Messages ──
-- Note: Prefix '30' replaces invalid 'm0'.
INSERT INTO public.messages (id, tenant_id, lead_id, channel, direction, "from", "to", body, status, twilio_sid, ai_drafted, approved_by, sent_at)
VALUES
  (
    '30000000-0000-0000-0000-000000000001',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000003',
    'sms',
    'inbound',
    '+15554567890',
    '+15550009999',
    'Hey what is the cost for tinting my 2018 Civic?',
    'read',
    'SM123456789',
    false,
    NULL,
    now() - interval '1 day'
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    'e128f688-9cbe-4244-91de-7e428a772413',
    '10000000-0000-0000-0000-000000000003',
    'sms',
    'outbound',
    '+15550009999',
    '+15554567890',
    'Hi Robert! Standard Carbon film for a Honda Civic sedan is $280 + tax, and Premium Ceramic (with maximum heat protection) is $420 + tax. Both include our lifetime warranty. When were you looking to get this done?',
    'delivered',
    'SM987654321',
    true,
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'),
    now() - interval '23 hours'
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Approval Queue ──
INSERT INTO public.approval_queue (id, tenant_id, type, lead_id, title, ai_content, edited_content, final_content, status, reviewed_by, reviewed_at, rejection_reason, metadata)
VALUES
  (
    'a0000000-0000-0000-0000-000000000010',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'sms_draft',
    '10000000-0000-0000-0000-000000000002',
    'PPF follow up for Jane Smith',
    'Hi Jane! We noticed you inquired about Paint Protection Film (PPF) for your Porsche 911 Carrera. We have custom Porsche patterns in stock and can fit you in this Thursday. Standard front kit starts at $1,899. Would you like us to reserve a slot?',
    NULL,
    NULL,
    'pending',
    NULL,
    NULL,
    NULL,
    '{"channel": "sms", "film_type": "ppf"}'
  ),
  (
    'a0000000-0000-0000-0000-000000000020',
    'e128f688-9cbe-4244-91de-7e428a772413',
    'quote',
    '10000000-0000-0000-0000-000000000004',
    'Fleet proposal for Williams Logistics',
    E'Estimate details:\n5x Ford Transit 250 side windows in Ceramic Tint (35% vlt)\nWholesale fleet rate: $220/vehicle\nTotal: $1,100 + HST\nEstimated completion: 2 business days.',
    NULL,
    NULL,
    'pending',
    NULL,
    NULL,
    NULL,
    '{"channel": "email", "client_type": "commercial"}'
  )
ON CONFLICT (id) DO NOTHING;


-- ── Seed Mock Timeline Events ──
-- Note: Prefix '70' replaces invalid 't0'.
INSERT INTO public.timeline_events (id, lead_id, customer_id, event_type, title, description, metadata, actor_id, actor_type, created_at)
VALUES
  (
    '70000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    NULL,
    'lead_created',
    'Lead intake captured',
    'Captured via Website Form integrations. utm_source: facebook.',
    '{"source": "website_form"}',
    NULL,
    'system',
    now() - interval '2 hours'
  ),
  (
    '70000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    NULL,
    'lead_scored',
    'AI Lead Scoring evaluated',
    'Lead evaluated as Hot (Score: 88). System matched vehicle year/make and high-intent ceramic tint request.',
    '{"score": 88, "tier": "hot"}',
    NULL,
    'ai',
    now() - interval '2 hours' + interval '1 minute'
  ),
  (
    '70000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000001',
    NULL,
    'lead_assigned',
    'Lead assigned to Sales Rep',
    'Assigned to Sales Rep User based on round-robin lead allocation queue.',
    '{"assigned_to": "sales_rep"}',
    NULL,
    'system',
    now() - interval '2 hours' + interval '2 minutes'
  ),
  (
    '70000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000001',
    'f0000000-0000-0000-0000-000000000001',
    'appointment_created',
    'Appointment Booking set',
    'Appointment confirmed for Saturday June 20 at 9:00 AM. Assigned to installer bay 2.',
    '{"appointment_id": "a0000000-0000-0000-0000-000000000001"}',
    (SELECT id FROM auth.users WHERE email = 'sales@filmbros.com'), -- sales rep
    'human',
    now() - interval '1 hour'
  )
ON CONFLICT (id) DO NOTHING;
