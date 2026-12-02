import { NextResponse } from 'next/server';
import { Poster, PosterVersion, TrashItem } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { serializePoster, syncPosterLayersAndUsage } from '@/lib/poster-helpers';
import { computeScheduledPurgeAt, updatePosterSchema } from '@/lib/security';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const poster = store.posters.find((p) => p._id === params.id);
    if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    const versions = store.posterVersions.filter((v) => v.posterId === params.id);
    return NextResponse.json({
      poster: serializePoster(poster),
      versions: versions.map((v) => ({
        id: String(v._id),
        version: v.version,
        title: v.title,
        status: v.status,
        note: v.note || '',
        changed_by_name: v.changedBy?.name || 'System',
        created_at: v.createdAt,
      })),
    });
  }

  try {
    const poster = await Poster.findById(params.id).populate('createdBy updatedBy', 'name').lean();
    if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    const versions = await PosterVersion.find({ posterId: params.id })
      .sort({ version: -1 })
      .limit(20)
      .populate('changedBy', 'name')
      .lean();

    return NextResponse.json({
      poster: serializePoster(poster as Record<string, any>),
      versions: versions.map((v: any) => ({
        id: String(v._id),
        version: v.version,
        title: v.title,
        status: v.status,
        note: v.note || '',
        changed_by_name: v.changedBy?.name || 'System',
        created_at: v.createdAt,
      })),
    });
  } catch {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = updatePosterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const d = parsed.data;

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const poster = store.posters.find((p) => p._id === params.id && !p.deletedAt);
      if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
      const prevStatus = poster.status;
      if (d.title !== undefined) poster.title = d.title;
      if (d.status !== undefined) poster.status = d.status;
      if (d.width !== undefined) poster.width = d.width;
      if (d.height !== undefined) poster.height = d.height;
      if (d.backgroundColor !== undefined) poster.backgroundColor = d.backgroundColor;
      if (d.layout !== undefined) poster.layout = d.layout;
      if (d.previewUrl !== undefined) poster.previewUrl = d.previewUrl;
      poster.updatedBy = { _id: auth.ctx.profile.id, name: auth.ctx.profile.name };
      poster.version = (poster.version || 1) + 1;
      poster.updatedAt = new Date().toISOString();

      store.posterVersions.unshift({
        _id: newDevId(),
        posterId: poster._id,
        version: poster.version,
        title: poster.title,
        status: poster.status,
        note: d.versionNote || (d.status && d.status !== prevStatus ? `Status changed to ${d.status}` : 'Edited design'),
        changedBy: { name: auth.ctx.profile.name },
        createdAt: poster.updatedAt,
      });

      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: d.status && d.status !== prevStatus ? `marked ${d.status}` : 'edited',
        entityType: 'poster',
        entityId: poster._id,
        entityName: poster.title,
      });

      return NextResponse.json({ poster: serializePoster(poster) });
    }

    const poster = await Poster.findById(params.id);
    if (!poster || poster.deletedAt) {
      return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    }

    const prevStatus = poster.status;

    if (d.title !== undefined) poster.title = d.title;
    if (d.status !== undefined) poster.status = d.status;
    if (d.width !== undefined) poster.width = d.width;
    if (d.height !== undefined) poster.height = d.height;
    if (d.backgroundColor !== undefined) poster.backgroundColor = d.backgroundColor;
    if (d.layout !== undefined) poster.layout = d.layout;
    if (d.previewUrl !== undefined) poster.previewUrl = d.previewUrl;
    poster.updatedBy = auth.ctx.profile.id;
    poster.version = (poster.version || 1) + 1;

    await poster.save();

    await PosterVersion.create({
      posterId: poster._id,
      version: poster.version,
      title: poster.title,
      status: poster.status,
      width: poster.width,
      height: poster.height,
      backgroundColor: poster.backgroundColor,
      layout: poster.layout,
      changedBy: auth.ctx.profile.id,
      note:
        d.versionNote ||
        (d.status && d.status !== prevStatus ? `Status changed to ${d.status}` : 'Edited design'),
    });

    if (d.layout !== undefined) {
      await syncPosterLayersAndUsage(String(poster._id), poster.layout);
    }

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: d.status && d.status !== prevStatus ? `marked ${d.status}` : 'edited',
      entityType: 'poster',
      entityId: String(poster._id),
      entityName: poster.title,
    });

    const populated = await Poster.findById(poster._id).populate('createdBy updatedBy', 'name').lean();
    return NextResponse.json({ poster: serializePoster(populated as Record<string, any>) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not update poster.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const now = new Date();
  const purgeAt = computeScheduledPurgeAt(now);

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const poster = store.posters.find((p) => p._id === params.id && !p.deletedAt);
    if (!poster) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    poster.deletedAt = now.toISOString();
    poster.deletedBy = { _id: auth.ctx.profile.id, name: auth.ctx.profile.name };
    poster.scheduledPurgeAt = purgeAt.toISOString();
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'moved to trash',
      entityType: 'poster',
      entityId: poster._id,
      entityName: poster.title,
    });
    return NextResponse.json({ success: true, scheduled_purge_at: purgeAt });
  }

  try {
    const poster = await Poster.findById(params.id);
    if (!poster || poster.deletedAt) {
      return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    }

    poster.deletedAt = now;
    poster.deletedBy = auth.ctx.profile.id;
    poster.scheduledPurgeAt = purgeAt;
    await poster.save();

    await TrashItem.create({
      entityType: 'poster',
      entityId: poster._id,
      title: poster.title,
      deletedBy: auth.ctx.profile.id,
      deletedAt: now,
      scheduledPurgeAt: purgeAt,
    });

    await syncPosterLayersAndUsage(String(poster._id), { elements: [] });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'moved to trash',
      entityType: 'poster',
      entityId: String(poster._id),
      entityName: poster.title,
    });

    return NextResponse.json({ success: true, scheduled_purge_at: purgeAt });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to move poster to trash.' },
      { status: 500 }
    );
  }
}
