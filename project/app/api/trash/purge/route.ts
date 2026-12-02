import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FoodImage, Poster, PosterLayer, PosterVersion, Template, TemplateVersion, TrashItem } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { runTrashCleanup } from '@/lib/queue';
import { deleteStoredObject } from '@/lib/storage';

const purgeSchema = z.object({
  entityType: z.enum(['poster', 'template', 'food_image']),
  entityId: z.string().min(1),
});

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    return NextResponse.json({
      success: true,
      summary: { purgedPosters: 0, purgedTemplates: 0, purgedFoodImages: 0, skippedRestored: 0 },
    });
  }

  const summary = await runTrashCleanup(new Date());
  return NextResponse.json({ success: true, summary });
}

export async function DELETE(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = purgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid permanent delete request.' }, { status: 400 });
  }

  const { entityType, entityId } = parsed.data;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    let title = entityId;
    if (entityType === 'poster') {
      title = store.posters.find((p) => p._id === entityId)?.title || entityId;
      store.posters = store.posters.filter((p) => p._id !== entityId);
    } else if (entityType === 'template') {
      title = store.templates.find((t) => t._id === entityId)?.name || entityId;
      store.templates = store.templates.filter((t) => t._id !== entityId);
    } else {
      title = store.foodImages.find((f) => f._id === entityId)?.name || entityId;
      store.foodImages = store.foodImages.filter((f) => f._id !== entityId);
    }
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'permanently deleted',
      entityType,
      entityId,
      entityName: title,
    });
    return NextResponse.json({ success: true });
  }

  let title = entityId;

  if (entityType === 'poster') {
    const doc = await Poster.findById(entityId);
    if (!doc || !doc.deletedAt) {
      return NextResponse.json({ error: 'Trashed poster not found (restored items cannot be purged).' }, { status: 404 });
    }
    title = doc.title;
    await Poster.deleteOne({ _id: doc._id });
    await PosterVersion.deleteMany({ posterId: doc._id });
    await PosterLayer.deleteMany({ posterId: doc._id });
  } else if (entityType === 'template') {
    const doc = await Template.findById(entityId);
    if (!doc || !doc.deletedAt) {
      return NextResponse.json({ error: 'Trashed template not found (restored items cannot be purged).' }, { status: 404 });
    }
    title = doc.name;
    await Template.deleteOne({ _id: doc._id });
    await TemplateVersion.deleteMany({ templateId: doc._id });
  } else {
    const doc = await FoodImage.findById(entityId);
    if (!doc || !doc.deletedAt) {
      return NextResponse.json({ error: 'Trashed food image not found.' }, { status: 404 });
    }
    title = doc.name;
    if (doc.storageKey) await deleteStoredObject(doc.storageKey);
    await FoodImage.deleteOne({ _id: doc._id });
  }

  await TrashItem.updateMany({ entityType, entityId, restoredAt: null }, { purgedAt: new Date() });

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'permanently deleted',
    entityType,
    entityId,
    entityName: title,
  });

  return NextResponse.json({ success: true });
}
