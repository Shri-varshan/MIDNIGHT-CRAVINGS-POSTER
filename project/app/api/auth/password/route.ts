import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Profile } from '@/lib/models';
import { hashPassword, recordActivity, requireAuth, verifyPassword } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid password payload.' },
        { status: 400 }
      );
    }

    if (isLocalDevNoDb()) {
      const user = getDevStore().profiles.find((p) => p._id === auth.ctx.profile.id);
      if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
      if (user.passwordHash && !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      user.passwordHash = await hashPassword(parsed.data.newPassword);
      return NextResponse.json({ success: true });
    }

    const user = await Profile.findById(auth.ctx.profile.id);
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });

    const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    user.passwordHash = await hashPassword(parsed.data.newPassword);
    user.passwordUpdatedAt = new Date();
    await user.save();

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'changed password',
      entityType: 'account',
      entityId: auth.ctx.profile.id,
      entityName: auth.ctx.profile.name,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to change password.' },
      { status: 500 }
    );
  }
}
