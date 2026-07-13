import { NextRequest, NextResponse } from 'next/server';
import { Wake500Agent } from '@/agents/wake500-agent';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  // Cron route security verification
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const agent = new Wake500Agent();
    await agent.execute();
    return NextResponse.json({ success: true, message: 'Wake500 scan complete' });
  } catch (error: any) {
    console.error('Cron wake500 failure:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', details: error.message },
      { status: 500 }
    );
  }
}

// Support GET for testing if TEST_MODE is active
export async function GET(req: NextRequest) {
  if (process.env.TEST_MODE !== 'true') {
    return NextResponse.json({ error: 'Method Not Allowed' }, { status: 405 });
  }
  
  try {
    const agent = new Wake500Agent();
    await agent.execute();
    return NextResponse.json({ success: true, message: 'Test Wake500 scan execution triggered' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
