'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/app-shell';
import type { TrashItemRow } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, RotateCcw, Trash2, Sparkles } from 'lucide-react';

export default function TrashPage() {
  const [items, setItems] = useState<TrashItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cleanupResult, setCleanupResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/trash', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function restore(item: TrashItemRow) {
    setBusyId(item.id);
    await fetch('/api/trash/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType: item.entity_type, entityId: item.entity_id }),
    });
    setBusyId(null);
    await load();
  }

  async function purge(item: TrashItemRow) {
    if (!window.confirm(`Permanently delete "${item.title}"? This action cannot be undone.`)) return;
    setBusyId(item.id);
    await fetch('/api/trash/purge', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType: item.entity_type, entityId: item.entity_id }),
    });
    setBusyId(null);
    await load();
  }

  async function runExpiredCleanup() {
    const res = await fetch('/api/trash/purge', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setCleanupResult(
        `Cleanup complete: purged ${data.summary.purgedPosters} posters, ${data.summary.purgedTemplates} templates, ${data.summary.purgedFoodImages} food images.`
      );
      await load();
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Trash / Recycle Bin"
        description="Deleted posters, templates, and food assets are retained for 30 days before automatic permanent deletion."
        action={
          <Button variant="outline" onClick={runExpiredCleanup}>
            <Sparkles className="h-4 w-4 mr-2" /> Run 30-day expired cleanup
          </Button>
        }
      />

      {cleanupResult && (
        <div className="mb-4 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-700">
          {cleanupResult}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-zinc-400" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-zinc-500">
            Trash is empty. Deleted items stay recoverable here for 30 days.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="uppercase text-[10px]">
                      {item.entity_type.replace('_', ' ')}
                    </Badge>
                    <p className="font-semibold text-zinc-900">{item.title}</p>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Deleted {new Date(item.deleted_at).toLocaleString()} by {item.deleted_by_name} · Scheduled permanent deletion:{' '}
                    <span className="font-medium text-zinc-800">
                      {new Date(item.scheduled_purge_at).toLocaleDateString()} ({item.days_remaining}d remaining)
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id}
                    onClick={() => void restore(item)}
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Restore
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busyId === item.id}
                    onClick={() => void purge(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete permanently
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
