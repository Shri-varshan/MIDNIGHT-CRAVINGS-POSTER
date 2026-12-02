import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FoodImage, Poster } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { STARTER_FOOD_IMAGES } from '@/lib/food-seed';
import { isNotDeletedFilter } from '@/lib/security';
import type { CanvasElement } from '@/lib/types';

const createFoodSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80).default('General'),
  tags: z.array(z.string()).optional(),
  url: z.string().min(1),
  storageKey: z.string().optional(),
  mimeType: z.string().optional(),
  sizeBytes: z.number().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
});

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const category = searchParams.get('category');

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const list = store.foodImages.filter((img) => {
      if (img.deletedAt) return false;
      if (category && category !== 'all' && img.category !== category) return false;
      if (search && !String(img.name).toLowerCase().includes(search)) return false;
      return true;
    });
    return NextResponse.json({
      images: list.map((img) => {
        const refs = store.posters
          .filter((p) => !p.deletedAt && (p.layout?.elements || []).some((el: CanvasElement) => el.type === 'image' && (el.foodImageId === img._id || el.src === img.url)))
          .map((p) => ({ id: p._id, title: p.title }));
        return {
          id: img._id,
          name: img.name,
          category: img.category,
          tags: img.tags || [],
          url: img.url,
          usage_count: refs.length,
          used_in_posters: refs,
          uploaded_by: img.uploadedBy?._id || null,
          created_at: img.createdAt,
          deleted_at: null,
        };
      }),
    });
  }

  const query: Record<string, unknown> = { ...isNotDeletedFilter() };
  if (category && category !== 'all') query.category = category;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
    ];
  }

  const [imagesCount, activePosters] = await Promise.all([
    FoodImage.countDocuments(),
    Poster.find(isNotDeletedFilter())
      .select({ title: 1, 'layout.elements.type': 1, 'layout.elements.foodImageId': 1 })
      .lean(),
  ]);

  if (imagesCount === 0) {
    await FoodImage.insertMany(
      STARTER_FOOD_IMAGES.map((f) => ({
        name: f.name,
        category: f.category,
        tags: f.tags,
        url: f.url,
        mimeType: 'image/jpeg',
        uploadedBy: auth.ctx.profile.id,
        usageCount: 0,
      }))
    );
  }

  const images = await FoodImage.find(query).sort({ createdAt: -1 }).populate('uploadedBy', 'name').lean();

  const usageByImageId = new Map<string, Array<{ id: string; title: string }>>();
  for (const poster of activePosters as Array<Record<string, any>>) {
    const els: CanvasElement[] = poster.layout?.elements || [];
    const seen = new Set<string>();
    for (const el of els) {
      if (el.type === 'image') {
        const refId = el.foodImageId || '';
        if (refId && !seen.has(refId)) {
          seen.add(refId);
          const list = usageByImageId.get(refId) ?? [];
          list.push({ id: String(poster._id), title: poster.title });
          usageByImageId.set(refId, list);
        }
      }
    }
  }

  return NextResponse.json({
    images: images.map((img: any) => {
      const id = String(img._id);
      const refs = usageByImageId.get(id) ?? [];
      return {
        id,
        name: img.name,
        category: img.category || 'General',
        tags: img.tags || [],
        url: img.url,
        mime_type: img.mimeType || 'image/jpeg',
        size_bytes: img.sizeBytes || 0,
        width: img.width || 0,
        height: img.height || 0,
        usage_count: refs.length || img.usageCount || 0,
        used_in_posters: refs,
        uploaded_by: img.uploadedBy ? String(img.uploadedBy._id ?? img.uploadedBy) : null,
        uploaded_by_name: img.uploadedBy?.name || 'Team',
        created_at: img.createdAt,
        deleted_at: img.deletedAt || null,
      };
    }),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = createFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid food image payload.' },
        { status: 400 }
      );
    }

    const d = parsed.data;

    if (isLocalDevNoDb()) {
      const id = newDevId();
      const now = new Date().toISOString();
      const item = {
        _id: id,
        name: d.name,
        category: d.category,
        tags: d.tags || [],
        url: d.url,
        storageKey: d.storageKey || null,
        mimeType: d.mimeType || 'image/jpeg',
        sizeBytes: d.sizeBytes || 0,
        width: d.width || 0,
        height: d.height || 0,
        uploadedBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        createdAt: now,
        deletedAt: null,
      };
      getDevStore().foodImages.unshift(item);
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'uploaded',
        entityType: 'food_image',
        entityId: id,
        entityName: item.name,
      });
      return NextResponse.json({
        image: {
          id,
          name: item.name,
          category: item.category,
          tags: item.tags,
          url: item.url,
          usage_count: 0,
          used_in_posters: [],
          uploaded_by: auth.ctx.profile.id,
          created_at: now,
          deleted_at: null,
        },
      }, { status: 201 });
    }

    const created = await FoodImage.create({
      name: d.name,
      category: d.category,
      tags: d.tags || [],
      url: d.url,
      storageKey: d.storageKey || null,
      mimeType: d.mimeType || 'image/jpeg',
      sizeBytes: d.sizeBytes || 0,
      width: d.width || 0,
      height: d.height || 0,
      uploadedBy: auth.ctx.profile.id,
      usageCount: 0,
    });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'uploaded',
      entityType: 'food_image',
      entityId: String(created._id),
      entityName: created.name,
      details: created.category,
    });

    return NextResponse.json(
      {
        image: {
          id: String(created._id),
          name: created.name,
          category: created.category,
          tags: created.tags,
          url: created.url,
          usage_count: 0,
          used_in_posters: [],
          uploaded_by: auth.ctx.profile.id,
          created_at: created.createdAt,
          deleted_at: null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to save food image.' },
      { status: 500 }
    );
  }
}
