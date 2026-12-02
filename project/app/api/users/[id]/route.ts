import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Profile, UserSession } from '@/lib/models';
import { hashPassword, recordActivity, requireAdmin } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

const patchUserSchema = z.object({
  active: z.boolean().optional(),
  role: z.enum(['admin', 'client_manager']).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  resetPassword: z.string().min(8).max(128).optional(),
});

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update.' },
        { status: 400 }
      );
    }

    if (isLocalDevNoDb()) {
      const target = getDevStore().profiles.find((u) => u._id === params.id);
      if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      if (target._id === auth.ctx.profile.id && parsed.data.active === false) {
        return NextResponse.json({ error: 'You cannot deactivate your own active account.' }, { status: 400 });
      }
      if (parsed.data.active !== undefined) target.active = parsed.data.active;
      if (parsed.data.role !== undefined) target.role = parsed.data.role;
      if (parsed.data.name !== undefined) target.name = parsed.data.name;
      if (parsed.data.resetPassword) target.passwordHash = await hashPassword(parsed.data.resetPassword);
      return NextResponse.json({
        user: {
          id: target._id,
          phone: target.phone,
          name: target.name,
          role: target.role,
          active: target.active,
          created_at: target.createdAt,
        },
      });
    }

    const target = await Profile.findById(params.id);
    if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

    if (String(target._id) === auth.ctx.profile.id && parsed.data.active === false) {
      return NextResponse.json({ error: 'You cannot deactivate your own active account.' }, { status: 400 });
    }

    if (parsed.data.active !== undefined) {
      target.active = parsed.data.active;
      if (!parsed.data.active) {
        await UserSession.updateMany({ userId: target._id, revokedAt: null }, { revokedAt: new Date() });
      }
    }
    if (parsed.data.role !== undefined) target.role = parsed.data.role;
    if (parsed.data.name !== undefined) target.name = parsed.data.name;
    if (parsed.data.resetPassword) {
      target.passwordHash = await hashPassword(parsed.data.resetPassword);
      target.passwordUpdatedAt = new Date();
    }

    await target.save();

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: parsed.data.active === false ? 'deactivated account' : 'updated account',
      entityType: 'account',
      entityId: String(target._id),
      entityName: target.name,
      metadata: { active: target.active, role: target.role },
    });

    return NextResponse.json({
      user: {
        id: String(target._id),
        phone: target.phone,
        name: target.name,
        role: target.role,
        active: target.active,
        created_at: target.createdAt,
        last_login_at: target.lastLoginAt ?? null,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to update user.' },
      { status: 500 }
    );
  }
}
