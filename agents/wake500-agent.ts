import { BaseAgent } from '../lib/agent-base';
import { createServerClient } from '../lib/supabase';
import { draftReactivationMessage } from '../lib/reactivation-drafter';
import { ReactivationCandidate } from '../types/db';

export class Wake500Agent extends BaseAgent {
  id = 'wake500-agent';

  async run(): Promise<void> {
    const supabase = createServerClient();

    // Fetch all candidates that are in 'new' or 'in_progress' status
    const { data: candidates, error: fetchError } = await supabase
      .from('reactivation_candidates')
      .select('*')
      .neq('status', 'suppressed')
      .neq('status', 'converted');

    if (fetchError) {
      throw new Error(`Failed to fetch reactivation candidates: ${fetchError.message}`);
    }

    if (!candidates || candidates.length === 0) {
      await this.logAction('run_cycle_skipped', null, null, null, 'No reactivation candidates to scan');
      return;
    }

    for (const candidate of (candidates as ReactivationCandidate[])) {
      try {
        await this.scoreAndEvaluate(candidate);
      } catch (err: any) {
        console.error(`Error processing candidate ${candidate.id}:`, err);
        await this.logAction(
          'candidate_evaluation_failed',
          candidate.id,
          'reactivation_candidates',
          null,
          'Failed to evaluate candidate',
          err.message || String(err)
        );
      }
    }
  }

  private async scoreAndEvaluate(candidate: ReactivationCandidate): Promise<void> {
    const supabase = createServerClient();
    let score = 0;
    const detectedSignals: string[] = [];

    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12

    // 1. Seasonal Trigger (April-September is peak film season in Ontario + last job > 12mo)
    const isPeakSeason = currentMonth >= 4 && currentMonth <= 9;
    let monthsSinceJob = 0;
    
    if (candidate.last_job_date) {
      const lastJob = new Date(candidate.last_job_date);
      const diffTime = Math.abs(now.getTime() - lastJob.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      monthsSinceJob = diffDays / 30;

      if (isPeakSeason && monthsSinceJob > 12) {
        score += 30;
        detectedSignals.push('Peak Season Re-installation');
      }

      // 2. Time since last job weights
      if (monthsSinceJob >= 12 && monthsSinceJob < 24) {
        score += 20;
        detectedSignals.push('1-2 Years Post-Installation');
      } else if (monthsSinceJob >= 24 && monthsSinceJob < 36) {
        score += 35;
        detectedSignals.push('2-3 Years Post-Installation');
      } else if (monthsSinceJob >= 36 && monthsSinceJob < 48) {
        score += 25;
        detectedSignals.push('3-4 Years Post-Installation');
      } else if (monthsSinceJob >= 48) {
        score += 15;
        detectedSignals.push('4+ Years Post-Installation');
      }
    }

    // 3. Large commercial job (sq_footage > 5000)
    if (candidate.sq_footage && candidate.sq_footage > 5000) {
      score += 20;
      detectedSignals.push('Large Commercial Property Scale');
    }

    // 4. External Signals (mock query or simulated check of permits/Apollo database)
    const mockSignals = candidate.signals as any[] || [];
    const hasLinkedInExpansion = mockSignals.some(s => s.type === 'linkedin_hiring' || s.type === 'linkedin_expansion');
    const hasNearbyPermits = mockSignals.some(s => s.type === 'nearby_permit');

    if (hasLinkedInExpansion) {
      score += 25;
      detectedSignals.push('Apollo/LinkedIn Business Expansion Detected');
    }
    if (hasNearbyPermits) {
      score += 15;
      detectedSignals.push('Local Construction/Permit Activity in Postal Code');
    }

    // Cap score at 100
    const finalScore = Math.min(score, 100);

    // Update candidate score and signals
    const { error: updateError } = await supabase
      .from('reactivation_candidates')
      .update({
        reactivation_score: finalScore,
        signals: detectedSignals,
      })
      .eq('id', candidate.id);

    if (updateError) throw updateError;

    // 5. Trigger Outreach generation if candidate scores >= 50 and is still 'new'
    if (finalScore >= 50 && candidate.status === 'new') {
      // Transition status to in_progress
      await supabase
        .from('reactivation_candidates')
        .update({ status: 'in_progress', last_contact_attempt: new Date().toISOString() })
        .eq('id', candidate.id);

      // Generate personalized outreach drafts (SMS + Email)
      const drafts = await draftReactivationMessage(candidate);

      // Create a virtual reactivation lead in the leads table so it binds into the follow-up flow
      const { data: virtualLead, error: leadError } = await supabase
        .from('leads')
        .insert({
          source: 'sms', // defaults to SMS outreach
          status: 'pending',
          phone_token: candidate.phone_token,
          email_token: candidate.email_token,
          message: `Reactivation Candidate: ${candidate.company_name || 'Individual'}. Original film: ${candidate.film_type || 'XPEL'}. Job Notes: ${candidate.job_notes || ''}`,
          icp_score: 'hot', // marked hot for reactivation focus
          icp_rationale: `Reactivation outreach scored ${finalScore}/100. Signals: ${detectedSignals.join(', ')}`,
        })
        .select('id')
        .single();

      if (leadError) throw leadError;

      // Enqueue the SMS draft in the follow_up_queue for Josh's approval
      const { error: queueError } = await supabase
        .from('follow_up_queue')
        .insert({
          lead_id: virtualLead.id,
          stage: '24h', // Treat as Stage 1 outreach
          channel: 'sms',
          scheduled_at: new Date().toISOString(), // Ready to approve immediately
          status: 'awaiting_approval',
          draft_content: drafts.sms_draft,
        });

      if (queueError) throw queueError;

      // Also enqueue the Email draft in the follow_up_queue
      const { error: emailQueueError } = await supabase
        .from('follow_up_queue')
        .insert({
          lead_id: virtualLead.id,
          stage: '48h', // Stage 2 outreach
          channel: 'email',
          scheduled_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Schedule 24h later
          status: 'awaiting_approval',
          draft_content: drafts.email_body,
        });

      if (emailQueueError) throw emailQueueError;

      await this.logAction(
        'reactivation_outreach_drafted',
        candidate.id,
        'reactivation_candidates',
        null,
        `Reactivation candidate reached threshold score (${finalScore}). Enqueued follow-up drafts.`
      );
    }
  }
}
