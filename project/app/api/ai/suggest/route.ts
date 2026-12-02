import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const baseUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');
  const body = await request.json();

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.AI_SERVICE_API_KEY) headers['x-api-key'] = process.env.AI_SERVICE_API_KEY;

    const res = await fetch(`${baseUrl}/v1/copy/suggest`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data.detail || data.error || 'AI copywriting provider not configured.' },
        { status: res.status }
      );
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      {
        error:
          'AI copywriting service unreachable. Ensure Python FastAPI service is running and OPENAI_API_KEY or GEMINI_API_KEY is configured.',
      },
      { status: 503 }
    );
  }
}
