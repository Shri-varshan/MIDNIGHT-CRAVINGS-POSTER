import { NextResponse } from 'next/server';
import { FoodImage, Poster, TrashItem } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { computeScheduledPurgeAt, isNotDeletedFilter } from '@/lib/security';
import type { CanvasElement } from '@/lib/types';

async function findReferencingPosters(imageId: string, imageUrl: string) {
  const posters = await Poster.find(isNotDeletedFilter())
    .select({ title: 1, 'layout.elements.type': 1, 'layout.elements.foodImageId': 1, 'layout.elements.src': 1 })
    .lean();
  const refs: Array<{ id: string; title: string }> = [];
  for (const p of posters as Array<Record<string, any>>) {
    const els: CanvasElement[] = p.layout?.elements || [];
    const uses = els.some(
      (el) => el.type === 'image' && (el.foodImageId === imageId || el.src === imageUrl)
    );
    if (uses) refs.push({ id: String(p._id), title: p.title });
  }
  return refs;
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json();

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const img = store.foodImages.find((i) => i._id === params.id && !i.deletedAt);
    if (!img) return NextResponse.json({ error: 'Food image not found.' }, { status: 404 });
    const oldUrl = img.url;
    if (body.name !== undefined) img.name = String(body.name).trim() || img.name;
    if (body.category !== undefined) img.category = String(body.category).trim() || img.category;
    if (body.url && body.url !== oldUrl) {
      img.url = String(body.url);
      for (const p of store.posters) {
        if (p.deletedAt) continue;
        p.layout.elements = (p.layout?.elements || []).map((el: CanvasElement) =>
          el.type === 'image' && (el.foodImageId === img._id || el.src === oldUrl)
            ? { ...el, src: img.url, foodImageId: img._id }
            : el
        );
      }
    }
    return NextResponse.json({ image: { id: img._id, name: img.name, category: img.category, url: img.url } });
  }

  const img = await FoodImage.findById(params.id);
  if (!img || img.deletedAt) {
    return NextResponse.json({ error: 'Food image not found.' }, { status: 404 });
  }

  const oldUrl = img.url;

  if (body.name !== undefined) img.name = String(body.name).trim() || img.name;
  if (body.category !== undefined) img.category = String(body.category).trim() || img.category;
  if (Array.isArray(body.tags)) img.tags = body.tags.map(String);

  if (body.url && body.url !== oldUrl) {
    img.url = String(body.url);
    if (body.storageKey) img.storageKey = String(body.storageKey);
    if (body.mimeType) img.mimeType = String(body.mimeType);
    if (body.sizeBytes) img.sizeBytes = Number(body.sizeBytes);
    if (body.width) img.width = Number(body.width);
    if (body.height) img.height = Number(body.height);

    const posters = await Poster.find(isNotDeletedFilter());
    for (const p of posters) {
      const els: CanvasElement[] = p.layout?.elements || [];
      let changed = false;
      const updatedEls = els.map((el) => {
        if (el.type === 'image' && (el.foodImageId === String(img._id) || el.src === oldUrl)) {
          changed = true;
          return { ...el, src: img.url, foodImageId: String(img._id) };
        }
        return el;
      });
      if (changed) {
        p.layout = { ...p.layout, elements: updatedEls };
        await p.save();
      }
    }
  }

  await img.save();
  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'updated',
    entityType: 'food_image',
    entityId: String(img._id),
    entityName: img.name,
  });

  return NextResponse.json({
    image: { id: String(img._id), name: img.name, category: img.category, tags: img.tags, url: img.url },
  });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const force = url.searchParams.get('force') === 'true';
  const replaceWithId = url.searchParams.get('replaceWithId');
  const now = new Date();
  const purgeAt = computeScheduledPurgeAt(now);

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const img = store.foodImages.find((i) => i._id === params.id && !i.deletedAt);
    if (!img) return NextResponse.json({ error: 'Food image not found.' }, { status: 404 });
    const refs = store.posters
      .filter((p) => !p.deletedAt && (p.layout?.elements || []).some((el: CanvasElement) => el.type === 'image' && (el.foodImageId === img._id || el.src === img.url)))
      .map((p) => ({ id: p._id, title: p.title }));

    if (refs.length > 0 && replaceWithId) {
      const rep = store.foodImages.find((i) => i._id === replaceWithId && !i.deletedAt);
      if (!rep) return NextResponse.json({ error: 'Replacement image not found.' }, { status: 404 });
      for (const p of store.posters) {
        if (p.deletedAt) continue;
        p.layout.elements = (p.layout?.elements || []).map((el: CanvasElement) =>
          el.type === 'image' && (el.foodImageId === img._id || el.src === img.url)
            ? { ...el, src: rep.url, foodImageId: rep._id }
            : el
        );
      }
    } else if (refs.length > 0 && !force) {
      return NextResponse.json(
        { error: `Image used in ${refs.length} poster(s).`, used_in_posters: refs },
        { status: 409 }
      );
    }
    img.deletedAt = now.toISOString();
    img.deletedBy = { _id: auth.ctx.profile.id, name: auth.ctx.profile.name };
    img.scheduledPurgeAt = purgeAt.toISOString();
    return NextResponse.json({ success: true });
  }

  const img = await FoodImage.findById(params.id);
  if (!img || img.deletedAt) {
    return NextResponse.json({ error: 'Food image not found.' }, { status: 404 });
  }

  const refs = await findReferencingPosters(String(img._id), img.url);

  if (refs.length > 0 && replaceWithId) {
    const replacement = await FoodImage.findOne({ _id: replaceWithId, ...isNotDeletedFilter() });
    if (!replacement) {
      return NextResponse.json({ error: 'Replacement food image not found.' }, { status: 404 });
    }
    const posters = await Poster.find(isNotDeletedFilter());
    for (const p of posters) {
      const els: CanvasElement[] = p.layout?.elements || [];
      let changed = false;
      const updatedEls = els.map((el) => {
        if (el.type === 'image' && (el.foodImageId === String(img._id) || el.src === img.url)) {
          changed = true;
          return { ...el, src: replacement.url, foodImageId: String(replacement._id) };
        }
        return el;
      });
      if (changed) {
        p.layout = { ...p.layout, elements: updatedEls };
        await p.save();
      }
    }
  } else if (refs.length > 0 && !force) {
    return NextResponse.json(
      {
        error: `This image is actively used in ${refs.length} poster(s). Choose a replacement image or confirm deletion.`,
        used_in_posters: refs,
      },
      { status: 409 }
    );
  }

  img.deletedAt = now;
  img.deletedBy = auth.ctx.profile.id;
  img.scheduledPurgeAt = purgeAt;
  await img.save();

  await TrashItem.create({
    entityType: 'food_image',
    entityId: img._id,
    title: img.name,
    category: img.category,
    deletedBy: auth.ctx.profile.id,
    deletedAt: now,
    scheduledPurgeAt: purgeAt,
  });

  await recordActivity({
    userId: auth.ctx.profile.id,
    userRole: auth.ctx.profile.role,
    action: 'moved to trash',
    entityType: 'food_image',
    entityId: String(img._id),
    entityName: img.name,
  });

  return NextResponse.json({ success: true });
}
