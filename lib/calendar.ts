import { createServerClient } from './supabase';

const TEST_MODE = process.env.TEST_MODE === 'true';

export interface CalendarSlot {
  time: string; // ISO string
  formatted: string; // e.g. "Tuesday, June 9 at 10:00 AM"
}

/**
 * Helper to fetch a fresh Google OAuth access token from Supabase credentials.
 */
export async function getGoogleAccessToken(): Promise<string> {
  const refreshToken = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN || '';
  
  if (!refreshToken) {
    throw new Error('Google Calendar refresh token is missing');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    throw new Error('Failed to refresh Google OAuth access token');
  }

  const data = await res.json();
  return data.access_token;
}

/**
 * Returns exactly 3 upcoming 30-minute slot options (earliest + spread over the next 3 business days, 9am-5pm EST).
 */
export async function getAvailableSlots(daysAhead = 7): Promise<CalendarSlot[]> {
  try {
    if (TEST_MODE) {
      const slots: CalendarSlot[] = [];
      const baseDate = new Date();
      
      let count = 0;
      let dayOffset = 1;
      
      while (count < 3 && dayOffset < 10) {
        const candidate = new Date(baseDate.getTime() + dayOffset * 24 * 60 * 60 * 1000);
        const day = candidate.getDay(); // 0 is Sunday, 6 is Saturday
        
        if (day !== 0 && day !== 6) {
          const hour = count === 0 ? 10 : count === 1 ? 14 : 11;
          candidate.setHours(hour, 0, 0, 0);

          const formatter = new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZone: 'America/New_York',
          });

          slots.push({
            time: candidate.toISOString(),
            formatted: formatter.format(candidate),
          });
          count++;
        }
        dayOffset++;
      }
      return slots;
    }

    const accessToken = await getGoogleAccessToken();
    const now = new Date();
    const maxTime = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

    const response = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        timeMin: now.toISOString(),
        timeMax: maxTime.toISOString(),
        timeZone: 'America/New_York',
        items: [{ id: 'primary' }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Google FreeBusy API returned status ${response.status}`);
    }

    const data = await response.json();
    const busyTimes: { start: string; end: string }[] = data.calendars?.primary?.busy || [];

    const slots: CalendarSlot[] = [];
    let checkDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    while (slots.length < 3 && checkDate.getTime() < maxTime.getTime()) {
      const day = checkDate.getDay();
      if (day !== 0 && day !== 6) {
        const hours = [10, 13, 15];
        for (const hour of hours) {
          const slotStart = new Date(checkDate);
          slotStart.setHours(hour, 0, 0, 0);
          const slotEnd = new Date(slotStart.getTime() + 30 * 60 * 1000);

          const isBusy = busyTimes.some((busy) => {
            const start = new Date(busy.start).getTime();
            const end = new Date(busy.end).getTime();
            return (slotStart.getTime() >= start && slotStart.getTime() < end) ||
                   (slotEnd.getTime() > start && slotEnd.getTime() <= end);
          });

          if (!isBusy) {
            const formatter = new Intl.DateTimeFormat('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
              timeZone: 'America/New_York',
            });

            slots.push({
              time: slotStart.toISOString(),
              formatted: formatter.format(slotStart),
            });

            if (slots.length === 3) break;
          }
        }
      }
      checkDate = new Date(checkDate.getTime() + 24 * 60 * 60 * 1000);
    }

    return slots;
  } catch (error) {
    console.error('Error fetching calendar slots, falling back to mock:', error);
    return [
      { time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), formatted: 'Tomorrow at 10:00 AM' },
      { time: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(), formatted: 'Day after tomorrow at 2:00 PM' },
      { time: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(), formatted: 'In three days at 11:00 AM' },
    ];
  }
}

/**
 * Books a discovery consultation slot on Google Calendar.
 */
export async function bookSlot(params: {
  name: string;
  projectType: string;
  slotTime: string;
}): Promise<{ success: boolean; eventId?: string; error?: string }> {
  try {
    const title = `Film Bros Consultation — ${params.name} — ${params.projectType}`;
    const start = new Date(params.slotTime);
    const end = new Date(start.getTime() + 30 * 60 * 1000);

    if (TEST_MODE) {
      console.log(`[TEST MODE CALENDAR] Created Event: "${title}" at ${start.toLocaleString()}`);
      return { success: true, eventId: `mock_gcal_event_${Date.now()}` };
    }

    const accessToken = await getGoogleAccessToken();
    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        summary: title,
        description: 'Auto-booked via Film Bros Voice Receptionist Agent',
        start: { dateTime: start.toISOString(), timeZone: 'America/New_York' },
        end: { dateTime: end.toISOString(), timeZone: 'America/New_York' },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Google Calendar booking API failed: ${res.status} ${errBody}`);
    }

    const data = await res.json();
    return { success: true, eventId: data.id };
  } catch (error: any) {
    console.error('Google Calendar bookSlot error:', error);
    return { success: false, error: error.message || String(error) };
  }
}
