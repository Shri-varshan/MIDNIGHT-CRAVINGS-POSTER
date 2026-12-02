'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/app-shell';
import type { ActivityRow } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Loader2, RefreshCw } from 'lucide-react';

export default function HistoryPage() {
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/activity?entityType=${encodeURIComponent(entityType)}&limit=100`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      setActivity(data.activity ?? []);
    }
    setLoading(false);
  }, [entityType]);

  useEffect(() => {
    void load();
  }, [load]);

  function exportAuditCsv() {
    if (activity.length === 0) return;
    const esc = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = [
      ['Timestamp', 'User', 'Role', 'Action', 'Entity Type', 'Entity Name', 'Details'].join(','),
      ...activity.map((item) =>
        [
          esc(item.created_at),
          esc(item.profile?.name || 'Team member'),
          esc(item.user_role || item.profile?.role || 'staff'),
          esc(item.action),
          esc(item.entity_type),
          esc(item.entity_name || ''),
          esc(item.details || ''),
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `midnight-cravings-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <PageHeader
        title="Activity & Poster History"
        description="Complete audit trail of poster creation, edits, exports, templates, food assets, branding, and accounts."
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={entityType} onValueChange={setEntityType}>
              <SelectTrigger aria-label="Filter activity by entity type" className="w-48 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All activity</SelectItem>
                <SelectItem value="poster">Posters</SelectItem>
                <SelectItem value="template">Templates</SelectItem>
                <SelectItem value="food_image">Food Library</SelectItem>
                <SelectItem value="schedule">Scheduling</SelectItem>
                <SelectItem value="branding">Branding</SelectItem>
                <SelectItem value="account">Accounts</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => void load()} aria-label="Refresh activity log" className="bg-white">
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 mr-1.5" /> Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={activity.length === 0}
              onClick={exportAuditCsv}
              className="bg-white"
            >
              <Download aria-hidden="true" className="h-3.5 w-3.5 mr-1.5" /> Export CSV
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="p-6">
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
            </div>
          ) : activity.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-10">No activity records match this filter.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {activity.map((item) => (
                <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-zinc-900">
                        {item.profile?.name || 'Team member'}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {item.user_role || item.profile?.role || 'staff'}
                      </Badge>
                      <span className="text-sm text-zinc-700">
                        {item.action} <span className="text-zinc-500">{item.entity_type}</span>{' '}
                        {item.entity_name && <strong className="text-zinc-900">{item.entity_name}</strong>}
                      </span>
                    </div>
                    {item.details && <p className="text-xs text-zinc-500">{item.details}</p>}
                  </div>
                  <span className="text-xs text-zinc-400 shrink-0">
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
