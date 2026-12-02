import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth-server';
import { verifyMediaSignature } from '@/lib/security';
import { readStoredObject } from '@/lib/storage';

export async function GET(request: Request, { params }: { params: { path: string[] } }) {
  const storageKey = (params.path || []).join('/');
  if (!storageKey || storageKey.includes('..')) {
    return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
  }

  const url = new URL(request.url);
  const exp = url.searchParams.get('exp');
  const sig = url.searchParams.get('sig');

  // Allow access either with a valid HMAC signature OR an authenticated active session cookie.
  const hasValidSig = verifyMediaSignature(storageKey, exp, sig);
  if (!hasValidSig) {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized media access' }, { status: 401 });
    }
  }

  const stored = await readStoredObject(storageKey);
  if (!stored) {
    return NextResponse.json({ error: 'Media not found' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
