import { NextResponse } from 'next/server';
import { Activity } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get('entityType');
  const limit = Math.min(200, Math.max(10, Number(searchParams.get('limit') || 80)));

  if (isLocalDevNoDb()) {
    const items = getDevStore().activities
      .filter((a) => !entityType || entityType === 'all' || a.entityType === entityType)
      .slice(0, limit);
    return NextResponse.json({
      activity: items.map((item) => ({
        id: String(item._id),
        user_id: item.userId ? String(item.userId._id ?? item.userId) : null,
        user_role: item.userRole || item.userId?.role || null,
        action: item.action,
        entity_type: item.entityType,
        entity_id: item.entityId || null,
        entity_name: item.entityName || '',
        details: item.details || '',
        metadata: item.metadata || {},
        created_at: item.createdAt,
        profile: item.userId && typeof item.userId === 'object' ? { name: item.userId.name, role: item.userId.role } : null,
      })),
    });
  }

  const query: Record<string, unknown> = {};
  if (entityType && entityType !== 'all') query.entityType = entityType;

  const logs = await Activity.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('userId', 'name role')
    .lean();

  return NextResponse.json({
    activity: logs.map((item: any) => ({
      id: String(item._id),
      user_id: item.userId ? String(item.userId._id ?? item.userId) : null,
      user_role: item.userRole || item.userId?.role || null,
      action: item.action,
      entity_type: item.entityType,
      entity_id: item.entityId || null,
      entity_name: item.entityName || '',
      details: item.details || '',
      metadata: item.metadata || {},
      created_at: item.createdAt,
      profile: item.userId && typeof item.userId === 'object' ? { name: item.userId.name, role: item.userId.role } : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: String(body.action || 'updated'),
      entityType: String(body.entityType || 'poster'),
      entityId: body.entityId ? String(body.entityId) : null,
      entityName: String(body.entityName || ''),
      details: String(body.details || ''),
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Unable to record activity' }, { status: 400 });
  }
}
