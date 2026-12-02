import { NextResponse } from 'next/server';
import { FoodImage, Poster, Template } from '@/lib/models';
import { requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';
import { computeScheduledPurgeAt } from '@/lib/security';

function daysRemaining(purgeAt: Date): number {
  return Math.max(0, Math.ceil((purgeAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
}

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const mapItems = (arr: any[], type: 'poster' | 'template' | 'food_image', titleKey: string) =>
      arr
        .filter((x) => Boolean(x.deletedAt))
        .map((x) => {
          const del = new Date(x.deletedAt);
          const purge = x.scheduledPurgeAt ? new Date(x.scheduledPurgeAt) : computeScheduledPurgeAt(del);
          return {
            id: `${type}:${x._id}`,
            entity_type: type,
            entity_id: x._id,
            title: x[titleKey],
            category: x.category,
            deleted_by_name: x.deletedBy?.name || 'Team member',
            deleted_at: del.toISOString(),
            scheduled_purge_at: purge.toISOString(),
            days_remaining: daysRemaining(purge),
          };
        });
    const items = [
      ...mapItems(store.posters, 'poster', 'title'),
      ...mapItems(store.templates, 'template', 'name'),
      ...mapItems(store.foodImages, 'food_image', 'name'),
    ].sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());
    return NextResponse.json({ items });
  }

  const [posters, templates, images] = await Promise.all([
    Poster.find({ deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).populate('deletedBy', 'name').lean(),
    Template.find({ deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).populate('deletedBy', 'name').lean(),
    FoodImage.find({ deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).populate('deletedBy', 'name').lean(),
  ]);

  const items = [
    ...posters.map((p: any) => {
      const del = new Date(p.deletedAt);
      const purge = p.scheduledPurgeAt ? new Date(p.scheduledPurgeAt) : computeScheduledPurgeAt(del);
      return {
        id: `poster:${p._id}`,
        entity_type: 'poster' as const,
        entity_id: String(p._id),
        title: p.title,
        deleted_by_name: p.deletedBy?.name || 'Team member',
        deleted_at: del.toISOString(),
        scheduled_purge_at: purge.toISOString(),
        days_remaining: daysRemaining(purge),
      };
    }),
    ...templates.map((t: any) => {
      const del = new Date(t.deletedAt);
      const purge = t.scheduledPurgeAt ? new Date(t.scheduledPurgeAt) : computeScheduledPurgeAt(del);
      return {
        id: `template:${t._id}`,
        entity_type: 'template' as const,
        entity_id: String(t._id),
        title: t.name,
        category: t.category,
        deleted_by_name: t.deletedBy?.name || 'Team member',
        deleted_at: del.toISOString(),
        scheduled_purge_at: purge.toISOString(),
        days_remaining: daysRemaining(purge),
      };
    }),
    ...images.map((i: any) => {
      const del = new Date(i.deletedAt);
      const purge = i.scheduledPurgeAt ? new Date(i.scheduledPurgeAt) : computeScheduledPurgeAt(del);
      return {
        id: `food_image:${i._id}`,
        entity_type: 'food_image' as const,
        entity_id: String(i._id),
        title: i.name,
        category: i.category,
        deleted_by_name: i.deletedBy?.name || 'Team member',
        deleted_at: del.toISOString(),
        scheduled_purge_at: purge.toISOString(),
        days_remaining: daysRemaining(purge),
      };
    }),
  ].sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());

  return NextResponse.json({ items });
}
