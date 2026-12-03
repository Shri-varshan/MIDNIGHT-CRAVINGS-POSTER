import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { Profile } from '@/lib/models';
import { createSession, hashPassword, recordActivity } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { checkRateLimit, getClientIp, normalizePhone, registerSchema } from '@/lib/security';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const raw = await request.json();
    const parsed = registerSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details.' },
        { status: 400 }
      );
    }

    const cleanPhone = normalizePhone(parsed.data.phone);

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      if (store.profiles.some((p) => p.phone === cleanPhone)) {
        return NextResponse.json({ error: 'An account with this phone number already exists.' }, { status: 409 });
      }
      const nonGuestCount = store.profiles.filter((p) => !p.isGuest).length;
      const assignedRole = nonGuestCount === 0 ? 'admin' : 'client_manager';
      const id = newDevId();
      const now = new Date().toISOString();
      store.profiles.unshift({
        _id: id,
        phone: cleanPhone,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
        role: assignedRole,
        active: true,
        isGuest: false,
        createdAt: now,
        lastLoginAt: now,
      });
      await createSession(id, { ip }, {
        phone: cleanPhone,
        name: parsed.data.name,
        role: assignedRole,
        isGuest: false,
      });
      await recordActivity({
        userId: id,
        userRole: assignedRole,
        action: 'created account',
        entityType: 'account',
        entityId: id,
        entityName: parsed.data.name,
      });
      return NextResponse.json({ success: true, role: assignedRole });
    }

    await connectToDatabase();
    const existing = await Profile.findOne({ phone: cleanPhone });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this phone number already exists.' },
        { status: 409 }
      );
    }

    const count = await Profile.countDocuments({ isGuest: { $ne: true } });
    const assignedRole = count === 0 ? 'admin' : 'client_manager';
    const passwordHash = await hashPassword(parsed.data.password);

    const profile = await Profile.create({
      phone: cleanPhone,
      name: parsed.data.name,
      passwordHash,
      role: assignedRole,
      active: true,
      isGuest: false,
      lastLoginAt: new Date(),
    });

    await createSession(String(profile._id), {
      userAgent: request.headers.get('user-agent') || undefined,
      ip,
    });
    await recordActivity({
      userId: String(profile._id),
      userRole: assignedRole,
      action: 'created account',
      entityType: 'account',
      entityId: String(profile._id),
      entityName: profile.name,
      metadata: { role: assignedRole },
    });

    return NextResponse.json({ success: true, role: assignedRole });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to create account.' },
      { status: 500 }
    );
  }
}
