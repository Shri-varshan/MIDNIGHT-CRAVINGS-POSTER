import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { Profile } from '@/lib/models';
import { createSession, hashPassword, recordActivity } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { checkRateLimit, getClientIp } from '@/lib/security';

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_ALLOW_GUEST === 'false') {
    return NextResponse.json({ error: 'Guest sign-in is disabled.' }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`guest:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many guest requests. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const tag = crypto.randomBytes(4).toString('hex');
    const guestName = `Guest ${tag.slice(0, 4).toUpperCase()}`;

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const id = newDevId();
      const now = new Date().toISOString();
      store.profiles.push({
        _id: id,
        phone: `guest-${tag}`,
        name: guestName,
        passwordHash: '',
        role: 'client_manager',
        active: true,
        isGuest: true,
        createdAt: now,
        lastLoginAt: now,
      });
      await createSession(id, { ip }, { phone: `guest-${tag}`, name: guestName, role: 'client_manager', isGuest: true });
      await recordActivity({
        userId: id,
        userRole: 'client_manager',
        action: 'started guest session',
        entityType: 'account',
        entityId: id,
        entityName: guestName,
      });
      return NextResponse.json({ success: true });
    }

    await connectToDatabase();
    const profile = await Profile.create({
      phone: `guest-${tag}`,
      name: guestName,
      passwordHash: await hashPassword(crypto.randomBytes(16).toString('hex')),
      role: 'client_manager',
      active: true,
      isGuest: true,
      lastLoginAt: new Date(),
    });

    await createSession(String(profile._id), {
      userAgent: request.headers.get('user-agent') || undefined,
      ip,
    });
    await recordActivity({
      userId: String(profile._id),
      userRole: 'client_manager',
      action: 'started guest session',
      entityType: 'account',
      entityId: String(profile._id),
      entityName: profile.name,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to start guest session.' },
      { status: 500 }
    );
  }
}
