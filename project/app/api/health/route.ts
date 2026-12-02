import { NextResponse } from 'next/server';
import { aiServiceUrl } from '@/lib/ai-runner';
import { isLocalDevNoDb } from '@/lib/dev-store';
import { connectToDatabase } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const deep = searchParams.get('deep') === '1';

  let dbStatus: 'ok' | 'memory_fallback' | 'error' = isLocalDevNoDb() ? 'memory_fallback' : 'ok';
  let dbError: string | null = null;

  if (!isLocalDevNoDb()) {
    try {
      await connectToDatabase();
    } catch (err) {
      dbStatus = 'error';
      dbError = err instanceof Error ? err.message : 'Database connection failed';
    }
  }

  let aiStatus: { connected: boolean; error?: string } | null = null;
  if (deep) {
    try {
      const res = await fetch(`${aiServiceUrl()}/health`, { signal: AbortSignal.timeout(2500) });
      aiStatus = res.ok ? { connected: true } : { connected: false, error: `HTTP ${res.status}` };
    } catch {
      aiStatus = { connected: false, error: 'AI service unreachable' };
    }
  }

  const healthy = dbStatus !== 'error';
  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      database: dbStatus,
      dbError,
      aiService: aiStatus,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
