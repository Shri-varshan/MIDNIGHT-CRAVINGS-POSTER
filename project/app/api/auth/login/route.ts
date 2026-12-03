import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { Profile } from '@/lib/models';
import { createSession, recordActivity, verifyPassword } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { checkRateLimit, getClientIp, loginSchema, normalizePhone } from '@/lib/security';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await request.json();
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Phone number and password are required.' }, { status: 400 });
    }

    const cleanPhone = normalizePhone(parsed.data.phone);

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const profile = store.profiles.find((p) => p.phone === cleanPhone);
      if (!profile) {
        return NextResponse.json({ error: 'Phone number or password is incorrect.' }, { status: 401 });
      }
      if (!profile.active) {
        return NextResponse.json({ error: 'This account has been deactivated.' }, { status: 403 });
      }
      const valid = await verifyPassword(parsed.data.password, profile.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: 'Phone number or password is incorrect.' }, { status: 401 });
      }
      profile.lastLoginAt = new Date().toISOString();
      await createSession(profile._id, { ip }, {
        phone: profile.phone,
        name: profile.name,
        role: profile.role,
        isGuest: Boolean(profile.isGuest),
      });
      await recordActivity({
        userId: profile._id,
        userRole: profile.role,
        action: 'signed in',
        entityType: 'account',
        entityId: profile._id,
        entityName: profile.name,
      });
      return NextResponse.json({
        success: true,
        profile: {
          id: profile._id,
          phone: profile.phone,
          name: profile.name,
          role: profile.role,
          active: profile.active,
        },
      });
    }

    await connectToDatabase();
    const profile = await Profile.findOne({ phone: cleanPhone });
    if (!profile) {
      return NextResponse.json({ error: 'Phone number or password is incorrect.' }, { status: 401 });
    }
    if (!profile.active) {
      return NextResponse.json(
        { error: 'This account has been deactivated. Contact an administrator.' },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, profile.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Phone number or password is incorrect.' }, { status: 401 });
    }

    profile.lastLoginAt = new Date();
    await profile.save();

    await createSession(String(profile._id), {
      userAgent: request.headers.get('user-agent') || undefined,
      ip,
    });
    await recordActivity({
      userId: String(profile._id),
      userRole: profile.role,
      action: 'signed in',
      entityType: 'account',
      entityId: String(profile._id),
      entityName: profile.name,
    });

    return NextResponse.json({
      success: true,
      profile: {
        id: String(profile._id),
        phone: profile.phone,
        name: profile.name,
        role: profile.role,
        active: profile.active,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to sign in.' },
      { status: 500 }
    );
  }
}
