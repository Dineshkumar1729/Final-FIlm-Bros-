import { createServerClient } from './supabase';

/**
 * Calculates the next valid send time according to the send window rules:
 * - Mon-Fri only
 * - 9:00 AM to 6:00 PM Eastern Time (EST/EDT)
 * @param baseTime Starting date
 * @param offsetHours Hours to add to the base time
 */
export function getNextValidSendTime(baseTime: Date, offsetHours: number): Date {
  const target = new Date(baseTime.getTime() + offsetHours * 60 * 60 * 1000);
  
  // Keep adjusting until it lands in the window
  while (true) {
    // Convert to Eastern Time representation
    // Using Intl.DateTimeFormat to retrieve components in America/New_York
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
    });

    const parts = formatter.formatToParts(target);
    const partMap = Object.fromEntries(parts.map(p => [p.type, p.value]));

    const day = partMap.weekday; // 'Mon', 'Tue', etc.
    const hour = parseInt(partMap.hour, 10);

    const isWeekend = day === 'Sat' || day === 'Sun';
    const isWorkingHours = hour >= 9 && hour < 18; // 9:00 AM to 6:00 PM

    if (!isWeekend && isWorkingHours) {
      break; // Valid send time!
    }

    // Otherwise, increment by 1 hour and check again
    target.setTime(target.getTime() + 60 * 60 * 1000);
  }

  return target;
}

/**
 * Checks if a lead has replied.
 */
export async function hasLeadReplied(leadId: string): Promise<boolean> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from('leads')
    .select('replied_at')
    .eq('id', leadId)
    .single();

  if (error) {
    console.error(`Error checking if lead ${leadId} replied:`, error);
    return false;
  }

  return data?.replied_at !== null;
}

/**
 * Cancels all remaining stages in the follow-up queue for a specific lead.
 */
export async function cancelRemainingStages(leadId: string, skipReason: string = 'Lead replied'): Promise<void> {
  const supabase = createServerClient();
  
  const { error } = await supabase
    .from('follow_up_queue')
    .update({
      status: 'skipped',
      skip_reason: skipReason,
    })
    .eq('lead_id', leadId)
    .eq('status', 'pending');

  if (error) {
    console.error(`Failed to cancel follow-up stages for lead ${leadId}:`, error);
  }
}
