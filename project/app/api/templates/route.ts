import { NextResponse } from 'next/server';
import { Template, TemplateVersion } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { serializeTemplate } from '@/lib/poster-helpers';
import { createTemplateSchema, isNotDeletedFilter } from '@/lib/security';
import { STARTER_TEMPLATES } from '@/lib/templates-seed';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const favoritesOnly = searchParams.get('favorites') === 'true';

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const filtered = store.templates.filter((t) => {
      if (t.deletedAt) return false;
      if (category && category !== 'all' && t.category !== category) return false;
      if (search && !String(t.name).toLowerCase().includes(search)) return false;
      if (favoritesOnly && !t.favoriteBy.includes(auth.ctx.profile.id)) return false;
      return true;
    });
    return NextResponse.json({
      templates: filtered.map((t) => serializeTemplate(t, auth.ctx.profile.id)),
    });
  }

  const totalCount = await Template.countDocuments();
  if (totalCount === 0) {
    await Template.insertMany(
      STARTER_TEMPLATES.map((tpl) => ({
        name: tpl.name,
        category: tpl.category,
        width: tpl.width,
        height: tpl.height,
        layout: tpl.layout,
        previewUrl: tpl.previewUrl || null,
        isFlatTemplate: Boolean(tpl.isFlatTemplate),
        sourceImageUrl: tpl.previewUrl || null,
        uploadedBy: auth.ctx.profile.id,
        updatedBy: auth.ctx.profile.id,
        version: 1,
      }))
    );
  }

  const query: Record<string, unknown> = { ...isNotDeletedFilter() };
  if (category && category !== 'all') query.category = category;
  if (search) query.name = { $regex: search, $options: 'i' };
  if (favoritesOnly) query.favoriteBy = auth.ctx.profile.id;

  const list = await Template.find(query)
    .sort({ updatedAt: -1 })
    .populate('uploadedBy', 'name')
    .lean();

  return NextResponse.json({
    templates: list.map((t) => serializeTemplate(t as Record<string, any>, auth.ctx.profile.id)),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const raw = await request.json();
    const parsed = createTemplateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid template data.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const layout =
      d.layout && typeof d.layout === 'object'
        ? d.layout
        : d.sourceImageUrl
        ? {
            backgroundColor: '#09090B',
            elements: [
              {
                id: 'flat-bg',
                name: 'Reference Background',
                roleTag: 'background',
                type: 'image',
                x: 0,
                y: 0,
                width: d.width,
                height: d.height,
                src: d.sourceImageUrl,
                fit: 'cover',
                rotation: 0,
                opacity: 1,
                locked: true,
                visible: true,
              },
            ],
          }
        : { backgroundColor: '#09090B', elements: [] };

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const now = new Date().toISOString();
      const id = newDevId();
      const created = {
        _id: id,
        name: d.name,
        category: d.category,
        width: d.width,
        height: d.height,
        layout,
        previewUrl: d.previewUrl || null,
        isFlatTemplate: Boolean(d.isFlatTemplate),
        sourceImageUrl: d.sourceImageUrl || null,
        favoriteBy: [] as string[],
        uploadedBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        updatedBy: auth.ctx.profile.id,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        deletedBy: null,
        scheduledPurgeAt: null,
      };
      store.templates.unshift(created);
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'uploaded',
        entityType: 'template',
        entityId: id,
        entityName: created.name,
      });
      return NextResponse.json({ template: serializeTemplate(created, auth.ctx.profile.id) }, { status: 201 });
    }

    const created = await Template.create({
      name: d.name,
      category: d.category,
      width: d.width,
      height: d.height,
      layout,
      previewUrl: d.previewUrl || null,
      isFlatTemplate: Boolean(d.isFlatTemplate),
      sourceImageUrl: d.sourceImageUrl || null,
      uploadedBy: auth.ctx.profile.id,
      updatedBy: auth.ctx.profile.id,
      version: 1,
    });

    await TemplateVersion.create({
      templateId: created._id,
      version: 1,
      name: created.name,
      category: created.category,
      width: created.width,
      height: created.height,
      layout: created.layout,
      changedBy: auth.ctx.profile.id,
      note: 'Uploaded template',
    });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'uploaded',
      entityType: 'template',
      entityId: String(created._id),
      entityName: created.name,
      details: created.category,
    });

    return NextResponse.json(
      { template: serializeTemplate(created.toObject(), auth.ctx.profile.id) },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to create template.' },
      { status: 500 }
    );
  }
}
