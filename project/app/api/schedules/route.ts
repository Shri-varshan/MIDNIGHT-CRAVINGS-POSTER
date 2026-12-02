import { NextResponse } from 'next/server';
import { ScheduledPost } from '@/lib/models';
import { requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { runScheduleReminders } from '@/lib/queue';

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    return NextResponse.json({
      schedules: store.schedules.map((s) => ({
        id: s._id,
        poster_id: s.posterId,
        poster_title: s.posterTitle,
        poster_status: s.posterStatus,
        publish_at: s.publishAt,
        timezone: s.timezone,
        status: s.status,
        notes: s.notes || '',
        created_by_name: s.createdByName || 'Team',
        history: s.history || [],
      })),
    });
  }

  await runScheduleReminders(new Date());

  const rows = await ScheduledPost.find()
    .sort({ publishAt: 1 })
    .populate('posterId', 'title status deletedAt')
    .populate('createdBy', 'name')
    .lean();

  const schedules = rows
    .filter((r: any) => r.posterId && !r.posterId.deletedAt)
    .map((r: any) => ({
      id: String(r._id),
      poster_id: String(r.posterId._id),
      poster_title: r.posterId.title,
      poster_status: r.posterId.status,
      publish_at: r.publishAt,
      timezone: r.timezone,
      status: r.status,
      notes: r.notes || '',
      created_by_name: r.createdBy?.name || 'Team',
      history: r.history || [],
    }));

  return NextResponse.json({ schedules });
}
