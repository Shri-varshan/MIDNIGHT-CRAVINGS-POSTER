import { FoodImage, Poster, PosterLayer } from './models';
import { isNotDeletedFilter } from './security';
import type { CanvasElement } from './types';

export function serializePoster(p: Record<string, any>) {
  return {
    id: String(p._id),
    title: p.title,
    status: p.status,
    width: p.width,
    height: p.height,
    background_color: p.backgroundColor || p.layout?.backgroundColor || '#09090B',
    layout: p.layout || { elements: [] },
    template_id: p.templateId ? String(p.templateId) : null,
    original_poster_url: p.originalPosterUrl || null,
    preview_url: p.previewUrl || null,
    ai_job_id: p.aiJobId ? String(p.aiJobId) : null,
    publish_at: p.publishAt || null,
    timezone: p.timezone || null,
    schedule_status: p.scheduleStatus || 'none',
    version: p.version ?? 1,
    created_by: p.createdBy ? String(p.createdBy._id ?? p.createdBy) : null,
    created_by_name: p.createdBy?.name || null,
    last_edited_by: p.updatedBy ? String(p.updatedBy._id ?? p.updatedBy) : null,
    last_edited_by_name: p.updatedBy?.name || null,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
    deleted_at: p.deletedAt || null,
    scheduled_purge_at: p.scheduledPurgeAt || null,
  };
}

export function serializeTemplate(t: Record<string, any>, currentUserId: string) {
  const favorites: string[] = Array.isArray(t.favoriteBy) ? t.favoriteBy.map((id: any) => String(id)) : [];
  return {
    id: String(t._id),
    name: t.name,
    category: t.category,
    width: t.width,
    height: t.height,
    layout: t.layout || { elements: [] },
    preview_url: t.previewUrl || null,
    is_flat_template: Boolean(t.isFlatTemplate),
    source_image_url: t.sourceImageUrl || null,
    is_favorite: favorites.includes(currentUserId),
    version: t.version ?? 1,
    created_by: t.uploadedBy ? String(t.uploadedBy._id ?? t.uploadedBy) : null,
    created_by_name: t.uploadedBy?.name || 'Midnight Cravings',
    created_at: t.createdAt,
    updated_at: t.updatedAt,
    deleted_at: t.deletedAt || null,
    scheduled_purge_at: t.scheduledPurgeAt || null,
  };
}

export async function syncPosterLayersAndUsage(posterId: string, layout: unknown) {
  const elements: CanvasElement[] =
    layout && typeof layout === 'object' && Array.isArray((layout as { elements?: unknown[] }).elements)
      ? (layout as { elements: CanvasElement[] }).elements
      : [];

  await PosterLayer.deleteMany({ posterId });
  if (elements.length > 0) {
    await PosterLayer.insertMany(
      elements.map((el, idx) => ({
        posterId,
        layerId: el.id || `layer_${idx}`,
        type: el.type || 'shape',
        roleTag: el.roleTag || 'general',
        order: idx,
        data: el,
      }))
    );
  }

  const activePosters = await Poster.find(isNotDeletedFilter())
    .select({ 'layout.elements.type': 1, 'layout.elements.foodImageId': 1 })
    .lean();
  const usageMap = new Map<string, number>();
  for (const ap of activePosters) {
    const els: CanvasElement[] = ap.layout?.elements || [];
    const seenInPoster = new Set<string>();
    for (const el of els) {
      if (el.type === 'image' && el.foodImageId && !seenInPoster.has(el.foodImageId)) {
        seenInPoster.add(el.foodImageId);
        usageMap.set(el.foodImageId, (usageMap.get(el.foodImageId) || 0) + 1);
      }
    }
  }
  const bulkOps: Parameters<typeof FoodImage.bulkWrite>[0] = [
    { updateMany: { filter: { usageCount: { $ne: 0 } }, update: { $set: { usageCount: 0 } } } },
  ];
  for (const [foodId, count] of Array.from(usageMap.entries())) {
    bulkOps.push({
      updateOne: { filter: { _id: foodId }, update: { $set: { usageCount: count } } },
    });
  }
  await FoodImage.bulkWrite(bulkOps, { ordered: false }).catch(() => {});
}
