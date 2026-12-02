import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Poster, ScheduledPost } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

const patchScheduleSchema = z.object({
  publishAt: z.string().optional(),
  timezone: z.string().optional(),
  status: z.enum(['scheduled', 'cancelled']).optional(),
  notes: z.string().max(400).optional(),
});

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = patchScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid schedule update.' }, { status: 400 });
  }

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const s = store.schedules.find((x) => x._id === params.id);
    if (!s) return NextResponse.json({ error: 'Schedule not found.' }, { status: 404 });
    if (parsed.data.publishAt) {
      s.publishAt = new Date(parsed.data.publishAt).toISOString();
      s.status = 'scheduled';
    }
    if (parsed.data.timezone) s.timezone = parsed.data.timezone;
    if (parsed.data.status) s.status = parsed.data.status;
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: s.status === 'cancelled' ? 'cancelled schedule' : 'updated schedule',
      entityType: 'schedule',
      entityId: String(s.posterId || params.id),
      entityName: 'Scheduled poster',
    });
    return NextResponse.json({ success: true });
  }

  const schedule = await ScheduledPost.findById(params.id);
  if (!schedule) return NextResponse.json({ error: 'Schedule not found.' }, { status: 404 });

  if (parsed.data.publishAt) {
    const dt = new Date(parsed.data.publishAt);
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json({ error: 'Invalid date/time.' }, { status: 400 });
    }
    schedule.publishAt = dt;
    schedule.status = 'scheduled';
  }
  if (parsed.data.timezone) schedule.timezone = parsed.data.timezone;
  if (parsed.data.notes !== undefined) schedule.notes = parsed.data.notes;
  if (parsed.data.status) schedule.status = parsed.data.status;

  schedule.updatedBy = auth.ctx.profile.id;
  schedule.history.push({
    action: parsed.data.status === 'cancelled' ? 'cancelled' : 'updated',
    at: new Date(),
    by: auth.ctx.profile.id,
    note: parsed.data.publishAt ? `New time: ${schedule.publishAt.toISOString()}` : undefined,
  });
  await schedule.save();

  await Poster.updateOne(
    { _id: schedule.posterId },
    {
      publishAt: schedule.status === 'cancelled' ? null : schedule.publishAt,
      timezone: schedule.timezone,
      scheduleStatus: schedule.status,
    }
  );

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: schedule.status === 'cancelled' ? 'cancelled schedule' : 'updated schedule',
    entityType: 'schedule',
    entityId: String(schedule.posterId),
    entityName: 'Scheduled poster',
  });

  return NextResponse.json({ success: true });
}
