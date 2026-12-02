import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Poster, ScheduledPost } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';

const scheduleSchema = z.object({
  publishAt: z.string().min(1),
  timezone: z.string().min(1).default('Asia/Kolkata'),
  notes: z.string().max(400).optional(),
});

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = scheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid publish date/time and timezone are required.' }, { status: 400 });
    }
    const publishDate = new Date(parsed.data.publishAt);
    if (Number.isNaN(publishDate.getTime())) {
      return NextResponse.json({ error: 'Invalid date/time format.' }, { status: 400 });
    }

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const poster = store.posters.find((p) => p._id === params.id && !p.deletedAt);
      if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
      poster.publishAt = publishDate.toISOString();
      poster.timezone = parsed.data.timezone;
      poster.scheduleStatus = 'scheduled';

      let sched = store.schedules.find((s) => s.posterId === poster._id && s.status !== 'cancelled');
      if (!sched) {
        sched = {
          _id: newDevId(),
          posterId: poster._id,
          posterTitle: poster.title,
          posterStatus: poster.status,
          publishAt: publishDate.toISOString(),
          timezone: parsed.data.timezone,
          status: 'scheduled',
          notes: parsed.data.notes || '',
          createdByName: auth.ctx.profile.name,
          history: [{ action: 'scheduled', at: new Date().toISOString() }],
        };
        store.schedules.push(sched);
      } else {
        sched.publishAt = publishDate.toISOString();
        sched.timezone = parsed.data.timezone;
        sched.history.push({ action: 'rescheduled', at: new Date().toISOString() });
      }
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'scheduled',
        entityType: 'poster',
        entityId: poster._id,
        entityName: poster.title,
      });
      return NextResponse.json({
        schedule: { id: sched._id, publish_at: sched.publishAt, timezone: sched.timezone, status: sched.status },
      });
    }

    const poster = await Poster.findById(params.id);
    if (!poster || poster.deletedAt) {
      return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    }

    poster.publishAt = publishDate;
    poster.timezone = parsed.data.timezone;
    poster.scheduleStatus = 'scheduled';
    await poster.save();

    let schedule = await ScheduledPost.findOne({ posterId: poster._id, status: { $ne: 'cancelled' } });
    if (!schedule) {
      schedule = new ScheduledPost({
        posterId: poster._id,
        publishAt: publishDate,
        timezone: parsed.data.timezone,
        status: 'scheduled',
        notes: parsed.data.notes || '',
        createdBy: auth.ctx.profile.id,
        updatedBy: auth.ctx.profile.id,
        history: [{ action: 'scheduled', at: new Date(), by: auth.ctx.profile.id }],
      });
    } else {
      schedule.publishAt = publishDate;
      schedule.timezone = parsed.data.timezone;
      schedule.status = 'scheduled';
      schedule.updatedBy = auth.ctx.profile.id;
      schedule.history.push({ action: 'rescheduled', at: new Date(), by: auth.ctx.profile.id });
    }
    await schedule.save();

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'scheduled',
      entityType: 'poster',
      entityId: String(poster._id),
      entityName: poster.title,
      details: `${publishDate.toISOString()} (${parsed.data.timezone})`,
    });

    return NextResponse.json({
      schedule: {
        id: String(schedule._id),
        publish_at: schedule.publishAt,
        timezone: schedule.timezone,
        status: schedule.status,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to schedule poster.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const poster = store.posters.find((p) => p._id === params.id);
    if (poster) {
      poster.publishAt = null;
      poster.scheduleStatus = 'cancelled';
    }
    for (const s of store.schedules) {
      if (s.posterId === params.id) s.status = 'cancelled';
    }
    return NextResponse.json({ success: true });
  }

  const poster = await Poster.findById(params.id);
  if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });

  poster.publishAt = null;
  poster.scheduleStatus = 'cancelled';
  await poster.save();

  await ScheduledPost.updateMany(
    { posterId: poster._id, status: { $ne: 'cancelled' } },
    {
      $set: { status: 'cancelled', updatedBy: auth.ctx.profile.id },
      $push: { history: { action: 'cancelled', at: new Date(), by: auth.ctx.profile.id } },
    }
  );

  return NextResponse.json({ success: true });
}
