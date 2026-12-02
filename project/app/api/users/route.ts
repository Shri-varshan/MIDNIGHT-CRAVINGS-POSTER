import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Profile } from '@/lib/models';
import { hashPassword, recordActivity, requireAdmin } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { normalizePhone } from '@/lib/security';

const createUserSchema = z.object({
  phone: z.string().trim().min(7).max(30),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'client_manager']).default('client_manager'),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const users = getDevStore().profiles.filter((u) => !u.isGuest);
    return NextResponse.json({
      users: users.map((u) => ({
        id: u._id,
        phone: u.phone,
        name: u.name,
        role: u.role,
        active: u.active,
        created_at: u.createdAt,
        last_login_at: u.lastLoginAt ?? null,
      })),
    });
  }

  const users = await Profile.find({ isGuest: { $ne: true } })
    .select('phone name role active createdAt lastLoginAt')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({
    users: users.map((u) => ({
      id: String(u._id),
      phone: u.phone,
      name: u.name,
      role: u.role,
      active: u.active,
      created_at: u.createdAt,
      last_login_at: u.lastLoginAt ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const raw = await request.json();
    const parsed = createUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user details.' },
        { status: 400 }
      );
    }

    const cleanPhone = normalizePhone(parsed.data.phone);

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      if (store.profiles.some((p) => p.phone === cleanPhone)) {
        return NextResponse.json({ error: 'Phone number is already registered.' }, { status: 409 });
      }
      const id = newDevId();
      const now = new Date().toISOString();
      const user = {
        _id: id,
        phone: cleanPhone,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
        role: parsed.data.role,
        active: true,
        isGuest: false,
        createdAt: now,
        lastLoginAt: null,
      };
      store.profiles.unshift(user);
      return NextResponse.json({
        user: { id, phone: user.phone, name: user.name, role: user.role, active: true, created_at: now },
      });
    }

    const exists = await Profile.findOne({ phone: cleanPhone });
    if (exists) {
      return NextResponse.json({ error: 'Phone number is already registered.' }, { status: 409 });
    }

    const created = await Profile.create({
      phone: cleanPhone,
      name: parsed.data.name,
      passwordHash: await hashPassword(parsed.data.password),
      role: parsed.data.role,
      active: true,
      isGuest: false,
    });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'created user account',
      entityType: 'account',
      entityId: String(created._id),
      entityName: created.name,
      details: `role: ${created.role}`,
    });

    return NextResponse.json({
      user: {
        id: String(created._id),
        phone: created.phone,
        name: created.name,
        role: created.role,
        active: created.active,
        created_at: created.createdAt,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not create user.' },
      { status: 500 }
    );
  }
}
