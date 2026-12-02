import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FoodImage, Poster, Template, TrashItem } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

const restoreSchema = z.object({
  entityType: z.enum(['poster', 'template', 'food_image']),
  entityId: z.string().min(1),
});

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid restore request.' }, { status: 400 });
  }

  const { entityType, entityId } = parsed.data;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const list =
      entityType === 'poster'
        ? store.posters
        : entityType === 'template'
        ? store.templates
        : store.foodImages;
    const item = list.find((x) => x._id === entityId);
    if (!item) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    item.deletedAt = null;
    item.deletedBy = null;
    item.scheduledPurgeAt = null;
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'restored',
      entityType,
      entityId,
      entityName: item.title || item.name,
    });
    return NextResponse.json({ success: true });
  }

  const now = new Date();
  let title = entityId;

  if (entityType === 'poster') {
    const doc = await Poster.findById(entityId);
    if (!doc) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    doc.deletedAt = null;
    doc.deletedBy = null;
    doc.scheduledPurgeAt = null;
    await doc.save();
    title = doc.title;
  } else if (entityType === 'template') {
    const doc = await Template.findById(entityId);
    if (!doc) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    doc.deletedAt = null;
    doc.deletedBy = null;
    doc.scheduledPurgeAt = null;
    await doc.save();
    title = doc.name;
  } else {
    const doc = await FoodImage.findById(entityId);
    if (!doc) return NextResponse.json({ error: 'Food image not found.' }, { status: 404 });
    doc.deletedAt = null;
    doc.deletedBy = null;
    doc.scheduledPurgeAt = null;
    await doc.save();
    title = doc.name;
  }

  await TrashItem.updateMany({ entityType, entityId, restoredAt: null }, { restoredAt: now });

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'restored',
    entityType,
    entityId,
    entityName: title,
  });

  return NextResponse.json({ success: true });
}
