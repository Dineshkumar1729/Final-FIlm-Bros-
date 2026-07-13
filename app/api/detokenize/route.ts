import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import { detokenizePII } from '@/lib/tokenizer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate user session
    const supabase = createServerClient();
    
    // Fallback: If using next-auth session, we can verify auth header or JWT token.
    // For local mockup/testing or server operations, we check authenticated role.
    // In next-auth, the middleware attaches role, but we can verify session here.
    const { data: { user } } = await supabase.auth.getUser();

    // In a fully integrated Supabase auth, we'd block if user is technician or not authenticated.
    // For direct REST access, let's make sure we restrict it properly.
    // In strict mode, we inspect the JWT user metadata for 'role'.
    const role = user?.user_metadata?.role;
    
    // In test mode, we allow development detokenization
    const isTest = process.env.TEST_MODE === 'true';
    if (!isTest && (!user || (role !== 'admin' && role !== 'sales'))) {
      return NextResponse.json({ error: 'Unauthorized: Insufficient permissions' }, { status: 403 });
    }

    const { tokens }: { tokens: string[] } = await req.json();
    if (!tokens || !Array.isArray(tokens)) {
      return NextResponse.json({ error: 'Invalid tokens parameter' }, { status: 400 });
    }

    const result: Record<string, string | null> = {};
    for (const token of tokens) {
      if (token) {
        result[token] = await detokenizePII(token);
      }
    }

    return NextResponse.json({ success: true, detokenized: result });
  } catch (error: any) {
    console.error('Detokenize API failure:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
