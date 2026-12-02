import { NextResponse } from 'next/server';
import { Template, TemplateVersion, TrashItem } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { serializeTemplate } from '@/lib/poster-helpers';
import { computeScheduledPurgeAt } from '@/lib/security';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const tpl = store.templates.find((t) => t._id === params.id);
    if (!tpl) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    const versions = store.templateVersions.filter((v) => v.templateId === params.id);
    return NextResponse.json({
      template: serializeTemplate(tpl, auth.ctx.profile.id),
      versions: versions.map((v) => ({
        id: String(v._id),
        version: v.version,
        name: v.name,
        note: v.note || '',
        changed_by_name: v.changedBy?.name || 'System',
        created_at: v.createdAt,
      })),
    });
  }

  const tpl = await Template.findById(params.id).populate('uploadedBy', 'name').lean();
  if (!tpl) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });

  const versions = await TemplateVersion.find({ templateId: params.id })
    .sort({ version: -1 })
    .limit(20)
    .populate('changedBy', 'name')
    .lean();

  return NextResponse.json({
    template: serializeTemplate(tpl as Record<string, any>, auth.ctx.profile.id),
    versions: versions.map((v: any) => ({
      id: String(v._id),
      version: v.version,
      name: v.name,
      note: v.note || '',
      changed_by_name: v.changedBy?.name || 'System',
      created_at: v.createdAt,
    })),
  });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    if (isLocalDevNoDb()) {
      const store = getDevStore();
      const tpl = store.templates.find((t) => t._id === params.id && !t.deletedAt);
      if (!tpl) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
      const uid = auth.ctx.profile.id;
      if (body.action === 'toggle_favorite') {
        if (tpl.favoriteBy.includes(uid)) tpl.favoriteBy = tpl.favoriteBy.filter((x: string) => x !== uid);
        else tpl.favoriteBy.push(uid);
        return NextResponse.json({ template: serializeTemplate(tpl, uid) });
      }
      if (body.action === 'duplicate') {
        const now = new Date().toISOString();
        const copy = {
          ...JSON.parse(JSON.stringify(tpl)),
          _id: newDevId(),
          name: `${tpl.name} (Copy)`,
          favoriteBy: [],
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        store.templates.unshift(copy);
        await recordActivity({
          userId: uid,
          userRole: auth.ctx.profile.role,
          action: 'duplicated',
          entityType: 'template',
          entityId: copy._id,
          entityName: copy.name,
        });
        return NextResponse.json({ template: serializeTemplate(copy, uid) });
      }
      if (body.name !== undefined) tpl.name = String(body.name).trim() || tpl.name;
      if (body.category !== undefined) tpl.category = String(body.category).trim() || tpl.category;
      if (body.width !== undefined) tpl.width = Number(body.width) || tpl.width;
      if (body.height !== undefined) tpl.height = Number(body.height) || tpl.height;
      if (body.layout !== undefined) tpl.layout = body.layout;
      if (body.previewUrl !== undefined) tpl.previewUrl = body.previewUrl;
      tpl.version = (tpl.version || 1) + 1;
      tpl.updatedAt = new Date().toISOString();
      store.templateVersions.unshift({
        _id: newDevId(),
        templateId: tpl._id,
        version: tpl.version,
        name: tpl.name,
        note: body.note || 'Updated template layout',
        changedBy: { name: auth.ctx.profile.name },
        createdAt: tpl.updatedAt,
      });
      await recordActivity({
        userId: uid,
        userRole: auth.ctx.profile.role,
        action: 'edited',
        entityType: 'template',
        entityId: tpl._id,
        entityName: tpl.name,
        details: body.note ? String(body.note) : '',
      });
      return NextResponse.json({ template: serializeTemplate(tpl, uid) });
    }

    const tpl = await Template.findById(params.id);
    if (!tpl || tpl.deletedAt) {
      return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    }

    if (body.action === 'toggle_favorite') {
      const uid = auth.ctx.profile.id;
      const exists = tpl.favoriteBy.some((id: any) => String(id) === uid);
      if (exists) tpl.favoriteBy = tpl.favoriteBy.filter((id: any) => String(id) !== uid);
      else tpl.favoriteBy.push(uid);
      await tpl.save();
      return NextResponse.json({ template: serializeTemplate(tpl.toObject(), uid) });
    }

    if (body.action === 'duplicate') {
      const copy = await Template.create({
        name: `${tpl.name} (Copy)`,
        category: tpl.category,
        width: tpl.width,
        height: tpl.height,
        layout: tpl.layout,
        previewUrl: tpl.previewUrl,
        isFlatTemplate: tpl.isFlatTemplate,
        sourceImageUrl: tpl.sourceImageUrl,
        uploadedBy: auth.ctx.profile.id,
        updatedBy: auth.ctx.profile.id,
        version: 1,
      });
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'duplicated',
        entityType: 'template',
        entityId: String(copy._id),
        entityName: copy.name,
      });
      return NextResponse.json({ template: serializeTemplate(copy.toObject(), auth.ctx.profile.id) });
    }

    if (body.name !== undefined) tpl.name = String(body.name).trim() || tpl.name;
    if (body.category !== undefined) tpl.category = String(body.category).trim() || tpl.category;
    if (body.width !== undefined) tpl.width = Number(body.width) || tpl.width;
    if (body.height !== undefined) tpl.height = Number(body.height) || tpl.height;
    if (body.layout !== undefined) tpl.layout = body.layout;
    if (body.previewUrl !== undefined) tpl.previewUrl = body.previewUrl;
    tpl.updatedBy = auth.ctx.profile.id;
    tpl.version = (tpl.version || 1) + 1;
    await tpl.save();

    await TemplateVersion.create({
      templateId: tpl._id,
      version: tpl.version,
      name: tpl.name,
      category: tpl.category,
      width: tpl.width,
      height: tpl.height,
      layout: tpl.layout,
      changedBy: auth.ctx.profile.id,
      note: body.note || 'Updated template layout',
    });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'edited',
      entityType: 'template',
      entityId: String(tpl._id),
      entityName: tpl.name,
    });

    return NextResponse.json({ template: serializeTemplate(tpl.toObject(), auth.ctx.profile.id) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to update template.' },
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
    const tpl = getDevStore().templates.find((t) => t._id === params.id && !t.deletedAt);
    if (!tpl) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    tpl.deletedAt = now.toISOString();
    tpl.deletedBy = { _id: auth.ctx.profile.id, name: auth.ctx.profile.name };
    tpl.scheduledPurgeAt = purgeAt.toISOString();
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'moved to trash',
      entityType: 'template',
      entityId: tpl._id,
      entityName: tpl.name,
    });
    return NextResponse.json({ success: true, scheduled_purge_at: purgeAt });
  }

  const tpl = await Template.findById(params.id);
  if (!tpl || tpl.deletedAt) {
    return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  }

  tpl.deletedAt = now;
  tpl.deletedBy = auth.ctx.profile.id;
  tpl.scheduledPurgeAt = purgeAt;
  await tpl.save();

  await TrashItem.create({
    entityType: 'template',
    entityId: tpl._id,
    title: tpl.name,
    category: tpl.category,
    deletedBy: auth.ctx.profile.id,
    deletedAt: now,
    scheduledPurgeAt: purgeAt,
  });

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'moved to trash',
    entityType: 'template',
    entityId: String(tpl._id),
    entityName: tpl.name,
  });

  return NextResponse.json({ success: true, scheduled_purge_at: purgeAt });
}
