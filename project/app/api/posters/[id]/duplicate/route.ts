import { NextResponse } from 'next/server';
import { Poster, PosterVersion } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { serializePoster, syncPosterLayersAndUsage } from '@/lib/poster-helpers';

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const s = store.posters.find((p) => p._id === params.id && !p.deletedAt);
    if (!s) return NextResponse.json({ error: 'Source poster not found.' }, { status: 404 });
    const now = new Date().toISOString();
    const id = newDevId();
    const copy = {
      ...JSON.parse(JSON.stringify(s)),
      _id: id,
      title: `${s.title} (Copy)`,
      status: 'draft',
      version: 1,
      createdBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
      updatedBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
      createdAt: now,
      updatedAt: now,
    };
    store.posters.unshift(copy);
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'duplicated',
      entityType: 'poster',
      entityId: id,
      entityName: copy.title,
    });
    return NextResponse.json({ poster: serializePoster(copy) }, { status: 201 });
  }

  const source = await Poster.findById(params.id).lean();
  if (!source || (source as any).deletedAt) {
    return NextResponse.json({ error: 'Source poster not found.' }, { status: 404 });
  }

  const s = source as any;
  const copyTitle = `${s.title} (Copy)`;
  const created = await Poster.create({
    title: copyTitle,
    status: 'draft',
    width: s.width,
    height: s.height,
    backgroundColor: s.backgroundColor || '#09090B',
    layout: s.layout,
    templateId: s.templateId || null,
    originalPosterUrl: s.originalPosterUrl || null,
    previewUrl: s.previewUrl || null,
    version: 1,
    createdBy: auth.ctx.profile.id,
    updatedBy: auth.ctx.profile.id,
  });

  await PosterVersion.create({
    posterId: created._id,
    version: 1,
    title: copyTitle,
    status: 'draft',
    width: s.width,
    height: s.height,
    backgroundColor: s.backgroundColor,
    layout: s.layout,
    changedBy: auth.ctx.profile.id,
    note: `Duplicated from "${s.title}"`,
  });

  await syncPosterLayersAndUsage(String(created._id), created.layout);

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'duplicated',
    entityType: 'poster',
    entityId: String(created._id),
    entityName: copyTitle,
    details: `From ${s.title}`,
  });

  const populated = await Poster.findById(created._id).populate('createdBy updatedBy', 'name').lean();
  return NextResponse.json({ poster: serializePoster(populated as Record<string, any>) }, { status: 201 });
}
