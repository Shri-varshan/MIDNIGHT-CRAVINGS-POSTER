import { NextResponse } from 'next/server';
import { Poster, PosterVersion, Template } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { serializePoster, syncPosterLayersAndUsage } from '@/lib/poster-helpers';
import { createPosterSchema, isNotDeletedFilter } from '@/lib/security';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const sortBy = searchParams.get('sort') === 'createdAt' ? 'createdAt' : 'updatedAt';

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const list = store.posters
      .filter((p) => {
        if (p.deletedAt) return false;
        if ((status === 'draft' || status === 'final') && p.status !== status) return false;
        if (search && !String(p.title).toLowerCase().includes(search)) return false;
        return true;
      })
      .sort((a, b) => new Date(b[sortBy]).getTime() - new Date(a[sortBy]).getTime());
    return NextResponse.json({ posters: list.map(serializePoster) });
  }

  const query: Record<string, unknown> = { ...isNotDeletedFilter() };
  if (status === 'draft' || status === 'final') query.status = status;
  if (search) query.title = { $regex: search, $options: 'i' };

  const posters = await Poster.find(query)
    .sort({ [sortBy]: -1 })
    .populate('createdBy updatedBy', 'name')
    .lean();

  return NextResponse.json({ posters: posters.map(serializePoster) });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const raw = await request.json();
    const parsed = createPosterSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid poster data.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let layout = d.layout && typeof d.layout === 'object' ? d.layout : { elements: [] };
    let width = d.width;
    let height = d.height;
    let backgroundColor = d.backgroundColor || layout.backgroundColor || '#09090B';

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      if (d.templateId) {
        const tpl = store.templates.find((t) => t._id === d.templateId && !t.deletedAt);
        if (tpl) {
          if (!d.layout) layout = JSON.parse(JSON.stringify(tpl.layout));
          width = tpl.width || width;
          height = tpl.height || height;
          backgroundColor = layout.backgroundColor || backgroundColor;
        }
      }
      const now = new Date().toISOString();
      const id = newDevId();
      const created = {
        _id: id,
        title: d.title,
        status: 'draft',
        width,
        height,
        backgroundColor,
        layout: { ...layout, backgroundColor },
        templateId: d.templateId || null,
        aiJobId: d.aiJobId || null,
        originalPosterUrl: d.originalPosterUrl || null,
        previewUrl: null,
        publishAt: null,
        timezone: 'Asia/Kolkata',
        scheduleStatus: 'none',
        version: 1,
        createdBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        updatedBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        deletedBy: null,
        scheduledPurgeAt: null,
      };
      store.posters.unshift(created);
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'created',
        entityType: 'poster',
        entityId: id,
        entityName: created.title,
      });
      return NextResponse.json({ poster: serializePoster(created) }, { status: 201 });
    }

    if (d.templateId) {
      const tpl = await Template.findOne({ _id: d.templateId, ...isNotDeletedFilter() }).lean();
      if (tpl) {
        if (!d.layout) layout = tpl.layout || { elements: [] };
        width = tpl.width || width;
        height = tpl.height || height;
        backgroundColor = layout.backgroundColor || backgroundColor;
      }
    }

    const created = await Poster.create({
      title: d.title,
      status: 'draft',
      width,
      height,
      backgroundColor,
      layout: { ...layout, backgroundColor },
      templateId: d.templateId || null,
      aiJobId: d.aiJobId || null,
      originalPosterUrl: d.originalPosterUrl || null,
      version: 1,
      createdBy: auth.ctx.profile.id,
      updatedBy: auth.ctx.profile.id,
    });

    await PosterVersion.create({
      posterId: created._id,
      version: 1,
      title: created.title,
      status: 'draft',
      width,
      height,
      backgroundColor,
      layout: created.layout,
      changedBy: auth.ctx.profile.id,
      note: d.templateId ? 'Created from template' : d.aiJobId ? 'Created from AI analysis' : 'Initial blank poster',
    });

    await syncPosterLayersAndUsage(String(created._id), created.layout);

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'created',
      entityType: 'poster',
      entityId: String(created._id),
      entityName: created.title,
    });

    const populated = await Poster.findById(created._id).populate('createdBy updatedBy', 'name').lean();
    return NextResponse.json({ poster: serializePoster(populated as Record<string, any>) }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to create poster.' },
      { status: 500 }
    );
  }
}
