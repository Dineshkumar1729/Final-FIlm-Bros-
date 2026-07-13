import { createServerClient } from './supabase';
import { logAction as logAuditAction } from './audit';
import { claudeComplete } from './claude';

export abstract class BaseAgent {
  /**
   * The unique identifier for the agent (e.g., 'lead-capture', 'followup', etc.)
   */
  abstract id: string;

  /**
   * Core logic of the agent to be implemented by child classes.
   */
  abstract run(): Promise<void>;

  /**
   * Non-blocking audit logger wrapper for the agent.
   */
  protected async logAction(
    actionType: string,
    recordId: string | null = null,
    recordTable: string | null = null,
    payloadHash: string | null = null,
    outcome: string | null = null,
    errorMessage: string | null = null
  ): Promise<void> {
    logAuditAction({
      agentId: this.id,
      actionType,
      recordId,
      recordTable,
      payloadHash,
      actor: 'agent',
      outcome,
      errorMessage,
    });
  }

  /**
   * Updates the heartbeat table with the agent's current state and execution timestamp.
   */
  protected async heartbeat(
    status: 'active' | 'paused' | 'error' = 'active',
    errorMessage: string | null = null,
    metadata: Record<string, unknown> | null = null
  ): Promise<void> {
    try {
      const supabase = createServerClient();
      const { error } = await supabase
        .from('health_checks')
        .upsert(
          {
            agent_id: this.id,
            status,
            last_run_at: new Date().toISOString(),
            error_message: errorMessage,
            metadata: metadata || {},
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'agent_id' }
        );

      if (error) {
        console.error(`[Agent ${this.id}] Heartbeat database error:`, error);
      }
    } catch (err) {
      console.error(`[Agent ${this.id}] Heartbeat execution exception:`, err);
    }
  }

  /**
   * Calls Claude to draft a message, and inserts the result into training_examples
   * so it can be reviewed and edited by human operators (HITL).
   */
  protected async draft(
    systemPrompt: string,
    userPrompt: string,
    context: Record<string, unknown> | null = null,
    stageTag: string | null = null
  ): Promise<string> {
    const originalDraft = await claudeComplete(userPrompt, systemPrompt, { agentId: this.id });

    try {
      const supabase = createServerClient();
      const { error } = await supabase
        .from('training_examples')
        .insert({
          agent_id: this.id,
          context: context || {},
          original_draft: originalDraft,
          edited_version: originalDraft, // Initially same until human operator edits
          stage_tag: stageTag || 'draft',
        });

      if (error) {
        console.error(`[Agent ${this.id}] Training example insert error:`, error);
      }
    } catch (err) {
      console.error(`[Agent ${this.id}] Training example insertion exception:`, err);
    }

    return originalDraft;
  }

  /**
   * Standardized execution method that wraps the abstract run() method
   * in a robust try-catch error boundary.
   */
  public async execute(): Promise<void> {
    try {
      await this.heartbeat('active');
      await this.run();
      await this.heartbeat('active');
    } catch (error: any) {
      const errMsg = error.message || String(error);
      console.error(`[Agent ${this.id}] critical run crash:`, error);
      await this.heartbeat('error', errMsg);
      await this.logAction('agent_crash', null, null, null, 'Execution aborted due to error', errMsg);
    }
  }
}
