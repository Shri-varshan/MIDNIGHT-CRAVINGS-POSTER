import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { isLocalDevNoDb } from '@/lib/dev-store';

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) {
    return NextResponse.json({
      profile: null,
      dbMode: isLocalDevNoDb() ? 'local_dev_memory' : 'mongodb',
    });
  }
  return NextResponse.json({
    profile: auth.ctx.profile,
    dbMode: isLocalDevNoDb() ? 'local_dev_memory' : 'mongodb',
  });
}
