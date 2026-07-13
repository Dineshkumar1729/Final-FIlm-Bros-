import { BaseAgent } from '../lib/agent-base';
import { createServerClient } from '../lib/supabase';
import { verifyConsentBasis } from '../lib/casl';
import { claudeComplete } from '../lib/claude';
import { detokenizePII } from '../lib/tokenizer';
import { SDRProspect } from '../types/db';

// Import the 8 connectors
import { PermitsConnector } from './sdr/sources/permits-connector';
import { PlacesConnector } from './sdr/sources/places-connector';
import { ApolloConnector } from './sdr/sources/apollo-connector';
import { NewsConnector } from './sdr/sources/news-connector';
import { LoopNetConnector } from './sdr/sources/loopnet-connector';
import { MpacConnector } from './sdr/sources/mpac-connector';
import { ExpansionDetector } from './sdr/sources/expansion-detector';
import { CompetitiveConnector } from './sdr/sources/competitive-connector';


export class SdraAgent extends BaseAgent {
  id = 'sdr-agent';

  async run(): Promise<void> {
    const supabase = createServerClient();

    // -------------------------------------------------------------
    // PHASE 1: Run 8 Connectors to fetch new prospects
    // -------------------------------------------------------------
    const connectors = [
      new PermitsConnector(),
      new PlacesConnector(),
      new ApolloConnector(),
      new NewsConnector(),
      new LoopNetConnector(),
      new MpacConnector(),
      new ExpansionDetector(),
      new CompetitiveConnector(),
    ];

    let newProspectsCount = 0;
    for (const conn of connectors) {
      try {
        const count = await conn.fetchProspects();
        newProspectsCount += count;
      } catch (err: any) {
        console.error(`SDR Connector [${conn.id}] failed during fetch:`, err);
        await this.logAction(
          'connector_failed',
          null,
          null,
          null,
          `Connector ${conn.id} crashed`,
          err.message || String(err)
        );
      }
    }

    await this.logAction('prospect_scraping_complete', null, null, null, `Discovered ${newProspectsCount} new B2B prospects`);

    // -------------------------------------------------------------
    // PHASE 2: CASL Compliance & Sequence Initiation
    // -------------------------------------------------------------
    const { data: newProspects, error: fetchErr } = await supabase
      .from('sdr_prospects')
      .select('*')
      .eq('status', 'new');

    if (fetchErr) throw fetchErr;

    for (const prospect of (newProspects || []) as SDRProspect[]) {
      try {
        // Enforce CASL verify check
        const isCompliant = await verifyConsentBasis(prospect);
        
        if (isCompliant) {
          // Move to sequencing, step 1
          await supabase
            .from('sdr_prospects')
            .update({ status: 'sequencing', outreach_sequence_step: 1, casl_verified_at: new Date().toISOString(), casl_consent_basis: 'legitimate_interest_commercial' })
            .eq('id', prospect.id);

          await this.logAction('prospect_sequence_started', prospect.id, 'sdr_prospects', null, `Initiated outreach sequence for ${prospect.business_name}`);
          
          // Generate first step draft connection request immediately
          await this.draftSequenceStep(prospect, 1);
        } else {
          // Hard block / Opt out
          await supabase
            .from('sdr_prospects')
            .update({ status: 'opted_out' })
            .eq('id', prospect.id);

          await this.logAction('prospect_blocked_casl', prospect.id, 'sdr_prospects', null, `Prospect ${prospect.business_name} blocked due to CASL non-compliance`);
        }
      } catch (err: any) {
        console.error(`Error verifying prospect ${prospect.id}:`, err);
      }
    }

    // -------------------------------------------------------------
    // PHASE 3: Sequence Progression
    // -------------------------------------------------------------
    // Check prospects currently in 'sequencing' status
    const { data: activeProspects } = await supabase
      .from('sdr_prospects')
      .select('*')
      .eq('status', 'sequencing');

    for (const prospect of (activeProspects || []) as SDRProspect[]) {
      try {
        // Check days since discovered
        const discovered = new Date(prospect.discovered_at);
        const daysElapsed = Math.floor((Date.now() - discovered.getTime()) / (1000 * 60 * 60 * 24));
        const currentStep = prospect.outreach_sequence_step;

        // Steps progression rules:
        // Step 1: LinkedIn Connection (Day 1) - generated on intake
        // Step 2: LinkedIn DM (Day 3)
        // Step 3: Pitch Email (Day 7)
        // Step 4: Follow-up Email (Day 14)
        let targetStep = currentStep;

        if (currentStep === 1 && daysElapsed >= 3) {
          targetStep = 2;
        } else if (currentStep === 2 && daysElapsed >= 7) {
          targetStep = 3;
        } else if (currentStep === 3 && daysElapsed >= 14) {
          targetStep = 4;
        }

        if (targetStep > currentStep) {
          // Check if previous step follow-up queue item is sent. If not sent yet, do not schedule next.
          // For simplicity, we just trigger next step generation.
          await supabase
            .from('sdr_prospects')
            .update({ outreach_sequence_step: targetStep })
            .eq('id', prospect.id);

          await this.draftSequenceStep(prospect, targetStep);
        }
      } catch (err: any) {
        console.error(`Error progressing prospect ${prospect.id}:`, err);
      }
    }
  }

  /**
   * Drafts outreach content for a specific sequence step using Claude Sonnet.
   * Enqueues it in the follow_up_queue for Josh's HITL approval.
   */
  private async draftSequenceStep(prospect: SDRProspect, step: number): Promise<void> {
    const supabase = createServerClient();

    // Create a virtual lead representation in the leads table to bind sdr outreach
    const { data: virtualLead } = await supabase
      .from('leads')
      .insert({
        source: 'sms', // Route DMs/connections as SMS to keep SMS tab neat
        status: 'pending',
        phone_token: prospect.contact_phone_token,
        email_token: prospect.contact_email_token,
        message: `SDR Prospect Opportunity: ${prospect.business_name}. Industry context: ${prospect.signal_text}`,
        icp_score: 'hot',
        icp_rationale: `SDR outreach generated step ${step}. Reason: CASL checked.`,
      })
      .select('id')
      .single();

    if (!virtualLead) return;

    let systemPrompt = '';
    let userPrompt = '';
    let channel: 'sms' | 'email' = 'sms';

    // Personalization helpers
    const rawName = prospect.contact_name_token ? await detokenizePII(prospect.contact_name_token) : 'Facilities Manager';

    if (step === 1) {
      // LinkedIn Connection request (Day 1)
      channel = 'sms'; // review as short text
      systemPrompt = `You are Josh, Sales Lead at Film Bros. Write a very brief LinkedIn connection note (MAX 280 characters).
Refer to local commercial window film installation context. Must feel completely casual and personalized. Do not use generic sales pitch.
Reference the customer as "{{Client Name}}".`;
      userPrompt = `Business name: ${prospect.business_name}
Signal details: ${prospect.signal_text}
Contact Name: ${rawName}
Title: ${prospect.contact_title}`;
    } else if (step === 2) {
      // LinkedIn DM (Day 3)
      channel = 'sms';
      systemPrompt = `You are Josh at Film Bros. Write a direct message to a LinkedIn connection (MAX 140 words).
Intro Film Bros window film installations. Reference heat loading, glare, or privacy depending on signal.
Never pushy. Must sign off "Cheers, Josh @ Film Bros".
Reference customer as "{{Client Name}}".`;
      userPrompt = `Business: ${prospect.business_name}
Signal text: ${prospect.signal_text}
Contact Name: ${rawName}`;
    } else if (step === 3) {
      // Pitch Email (Day 7)
      channel = 'email';
      systemPrompt = `You are Josh at Film Bros. Write a professional cold pitch email (MAX 200 words).
Explain how Film Bros premium XPEL sun control window films resolve heat and UV issues, improve building efficiency, and offer lifetime warranties.
Sign off: "Best, Josh".
Reference customer as "{{Client Name}}".`;
      userPrompt = `Business: ${prospect.business_name}
Signal text: ${prospect.signal_text}
Contact Name: ${rawName}`;
    } else if (step === 4) {
      // Nurture / disengagement Email (Day 14)
      channel = 'email';
      systemPrompt = `You are Josh at Film Bros. Write a quick final follow-up email (MAX 100 words).
State that we understand timing might not be right, and give them a simple, polite way to disengage.
Sign off: "Best, Josh".
Reference customer as "{{Client Name}}".`;
      userPrompt = `Business: ${prospect.business_name}
Contact Name: ${rawName}`;
    }

    const draftText = await claudeComplete(userPrompt, systemPrompt, {
      agentId: this.id,
      temperature: 0.3,
    });

    // Enqueue draft in the follow_up_queue linked to virtual lead
    await supabase
      .from('follow_up_queue')
      .insert({
        lead_id: virtualLead.id,
        stage: step === 4 ? '5day' : step === 3 ? 'email' : step === 2 ? '72h' : '24h', // maps step to stage tags
        channel,
        scheduled_at: new Date().toISOString(),
        status: 'awaiting_approval',
        draft_content: draftText,
      });

    await this.logAction(
      'sdr_draft_enqueued',
      virtualLead.id,
      'leads',
      null,
      `SDR Step ${step} draft created for prospect ${prospect.business_name}`
    );
  }
}
