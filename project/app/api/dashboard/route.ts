import { NextResponse } from 'next/server';
import { Poster, Template, FoodImage, Activity, ScheduledPost } from '@/lib/models';
import { requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { isNotDeletedFilter } from '@/lib/security';

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const serializePoster = (poster: any) => ({
    id: String(poster._id),
    title: poster.title,
    status: poster.status,
    width: poster.width,
    height: poster.height,
    background_color: poster.backgroundColor || '#09090B',
    layout: poster.layout,
    preview_url: poster.previewUrl || null,
    publish_at: poster.publishAt || null,
    created_by_name: poster.createdBy?.name || null,
    last_edited_by_name: poster.updatedBy?.name || null,
    updated_at: poster.updatedAt,
    created_at: poster.createdAt,
  });

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const activePosters = store.posters.filter((p) => !p.deletedAt);
    const activeTemplates = store.templates.filter((t) => !t.deletedAt);
    const activeFood = store.foodImages.filter((f) => !f.deletedAt);
    const recentEdited = [...activePosters]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);
    const recentCreated = [...activePosters]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    return NextResponse.json({
      posters: recentEdited.map(serializePoster),
      recentCreated: recentCreated.map(serializePoster),
      templates: activeTemplates.slice(0, 4).map((t) => ({
        id: String(t._id),
        name: t.name,
        category: t.category,
        width: t.width,
        height: t.height,
        preview_url: t.previewUrl || null,
        updated_at: t.updatedAt,
      })),
      activity: store.activities.slice(0, 10).map((item) => ({
        id: String(item._id),
        action: item.action,
        entity_type: item.entityType,
        entity_id: item.entityId || null,
        entity_name: item.entityName || '',
        details: item.details || '',
        created_at: item.createdAt,
        profile: item.userId ? { name: item.userId.name, role: item.userId.role } : null,
      })),
      stats: {
        totalPosters: activePosters.length,
        draftPosters: activePosters.filter((p) => p.status === 'draft').length,
        finalPosters: activePosters.filter((p) => p.status === 'final').length,
        scheduledPosters: store.schedules.filter(
          (s) => s.status === 'scheduled' && new Date(s.publishAt) > new Date()
        ).length,
        totalTemplates: activeTemplates.length,
        foodImages: activeFood.length,
        deletedPosters: store.posters.filter((p) => Boolean(p.deletedAt)).length,
      },
    });
  }

  try {
    const activeFilter = isNotDeletedFilter();
    const [
      recentEdited,
      recentCreated,
      templates,
      activities,
      totalPosters,
      draftPosters,
      finalPosters,
      scheduledPosters,
      totalTemplates,
      foodImages,
      deletedPosters,
    ] = await Promise.all([
      Poster.find(activeFilter).sort({ updatedAt: -1 }).limit(6).populate('createdBy updatedBy', 'name').lean(),
      Poster.find(activeFilter).sort({ createdAt: -1 }).limit(5).populate('createdBy updatedBy', 'name').lean(),
      Template.find(activeFilter).sort({ updatedAt: -1 }).limit(4).lean(),
      Activity.find().sort({ createdAt: -1 }).limit(10).populate('userId', 'name role').lean(),
      Poster.countDocuments(activeFilter),
      Poster.countDocuments({ ...activeFilter, status: 'draft' }),
      Poster.countDocuments({ ...activeFilter, status: 'final' }),
      ScheduledPost.countDocuments({ status: 'scheduled', publishAt: { $gt: new Date() } }),
      Template.countDocuments(activeFilter),
      FoodImage.countDocuments(activeFilter),
      Poster.countDocuments({ deletedAt: { $ne: null } }),
    ]);

    return NextResponse.json({
      posters: recentEdited.map(serializePoster),
      recentCreated: recentCreated.map(serializePoster),
      templates: templates.map((t: any) => ({
        id: String(t._id),
        name: t.name,
        category: t.category,
        width: t.width,
        height: t.height,
        preview_url: t.previewUrl || null,
        updated_at: t.updatedAt,
      })),
      activity: activities.map((item: any) => ({
        id: String(item._id),
        action: item.action,
        entity_type: item.entityType,
        entity_id: item.entityId || null,
        entity_name: item.entityName || '',
        details: item.details || '',
        created_at: item.createdAt,
        profile: item.userId && typeof item.userId === 'object' ? { name: item.userId.name, role: item.userId.role } : null,
      })),
      stats: {
        totalPosters,
        draftPosters,
        finalPosters,
        scheduledPosters,
        totalTemplates,
        foodImages,
        deletedPosters,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to load dashboard.' },
      { status: 500 }
    );
  }
}
