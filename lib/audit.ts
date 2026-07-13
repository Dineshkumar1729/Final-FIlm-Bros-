import { createServerClient } from './supabase';

export interface LogActionParams {
  agentId: string;
  actionType: string;
  recordId?: string | null;
  recordTable?: string | null;
  payloadHash?: string | null;
  actor?: 'agent' | 'adam' | 'josh' | 'technician';
  outcome?: string | null;
  errorMessage?: string | null;
}

/**
 * Logs an action to the agent_actions table in a non-blocking, fire-and-forget manner.
 * Never throws, never awaited.
 */
export function logAction(params: LogActionParams): void {
  try {
    const supabase = createServerClient();
    void Promise.resolve(
      supabase
        .from('agent_actions')
        .insert({
          agent_id: params.agentId,
          action_type: params.actionType,
          record_id: params.recordId || null,
          record_table: params.recordTable || null,
          payload_hash: params.payloadHash || null,
          actor: params.actor || 'agent',
          outcome: params.outcome || null,
          error_message: params.errorMessage || null,
        })
    ).then(({ error }) => {
      if (error) {
        console.error('Audit Log Error from Supabase:', error);
      }
    }).catch((err: unknown) => {
      console.error('Audit Log Promise Exception:', err);
    });
  } catch (err) {
    console.error('Audit Log Exception:', err);
  }
}

