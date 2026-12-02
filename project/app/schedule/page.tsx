'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell, PageHeader } from '@/components/app-shell';
import type { ScheduledPostRow } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { CalendarClock, Loader2, XCircle, ExternalLink } from 'lucide-react';

export default function SchedulePage() {
  const [schedules, setSchedules] = useState<ScheduledPostRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/schedules', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setSchedules(data.schedules ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancelSchedule(id: string) {
    await fetch(`/api/schedules/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    await load();
  }

  async function reschedule(id: string, dateValue: string) {
    if (!dateValue) return;
    await fetch(`/api/schedules/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publishAt: new Date(dateValue).toISOString() }),
    });
    await load();
  }

  return (
    <AppShell>
      <PageHeader
        title="Poster Scheduling"
        description="Scheduled publishing reminders with timezone tracking. Third-party social auto-posting requires connecting platform APIs."
      />

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-zinc-400" />
        </div>
      ) : schedules.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-zinc-500">
            No scheduled posters yet. Open any poster in the studio and click Schedule.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CalendarClock className="h-4 w-4 text-yellow-500" />
                    <Link href={`/posters/${s.poster_id}/edit`} className="font-semibold text-zinc-900 hover:underline flex items-center gap-1">
                      {s.poster_title} <ExternalLink className="h-3 w-3" />
                    </Link>
                    <Badge
                      variant={s.status === 'cancelled' ? 'destructive' : 'secondary'}
                      className={s.status === 'reminder_ready' ? 'bg-yellow-400 text-zinc-950' : ''}
                    >
                      {s.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Target time: {new Date(s.publish_at).toLocaleString()} ({s.timezone}) · Scheduled by {s.created_by_name}
                  </p>
                </div>

                {s.status !== 'cancelled' && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="datetime-local"
                      className="h-8 text-xs w-48"
                      onChange={(e) => void reschedule(s.id, e.target.value)}
                    />
                    <Button size="sm" variant="outline" className="text-red-600" onClick={() => void cancelSchedule(s.id)}>
                      <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
