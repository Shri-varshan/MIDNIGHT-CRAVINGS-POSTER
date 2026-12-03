'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell, PageHeader } from '@/components/app-shell';
import { useAuth } from '@/lib/auth-mongo';
import type { PosterRow, TemplateRow, ActivityRow } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  FilePlus2,
  FileStack,
  Images,
  Library,
  Clock,
  Trash2,
  Sparkles,
  ArrowRight,
  Loader2,
  CheckCircle2,
  FileEdit,
} from 'lucide-react';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [recentEdited, setRecentEdited] = useState<PosterRow[]>([]);
  const [recentCreated, setRecentCreated] = useState<PosterRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [stats, setStats] = useState({
    totalPosters: 0,
    draftPosters: 0,
    finalPosters: 0,
    scheduledPosters: 0,
    totalTemplates: 0,
    foodImages: 0,
    deletedPosters: 0,
  });

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch('/api/dashboard', { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          setRecentEdited(data.posters ?? []);
          setRecentCreated(data.recentCreated ?? []);
          setTemplates(data.templates ?? []);
          setActivity(data.activity ?? []);
          if (data.stats) setStats(data.stats);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const statCards = [
    { label: 'Total posters', value: stats.totalPosters, icon: FileStack, href: '/posters' },
    { label: 'Drafts', value: stats.draftPosters, icon: FileEdit, href: '/posters?status=draft' },
    { label: 'Final ready', value: stats.finalPosters, icon: CheckCircle2, href: '/posters?status=final' },
    { label: 'Scheduled', value: stats.scheduledPosters, icon: Clock, href: '/schedule' },
    { label: 'Templates', value: stats.totalTemplates, icon: Images, href: '/templates' },
    { label: 'Food library', value: stats.foodImages, icon: Library, href: '/library' },
    { label: 'In Trash', value: stats.deletedPosters, icon: Trash2, href: '/trash' },
  ];

  return (
    <AppShell>
      <PageHeader
        title={`Welcome back, ${profile?.name?.split(' ')[0] || 'Chef'}`}
        description="Midnight Cravings creative workspace — build from templates or transform reference posters with AI."
        action={
          <>
            <Link href="/import">
              <Button variant="outline" className="border-zinc-900 text-zinc-900 hover:bg-zinc-900 hover:text-yellow-400">
                <Sparkles className="h-4 w-4 mr-2" /> Upload reference poster
              </Button>
            </Link>
            <Link href="/posters/new">
              <Button className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold">
                <FilePlus2 className="h-4 w-4 mr-2" /> New poster
              </Button>
            </Link>
          </>
        }
      />

      {/* Creative Hero Banner */}
      <div className="mb-6 rounded-2xl bg-zinc-950 text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-zinc-800 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-yellow-400/15 px-3 py-1 text-xs font-semibold text-yellow-400">
            <Sparkles className="h-3.5 w-3.5" /> Midnight Cravings Studio
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Launch tonight’s promo in minutes
          </h2>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Pick a real Midnight Cravings template to swap dishes and words in seconds, or upload any restaurant poster to replace branding free without monthly AI subscriptions.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/templates">
            <Button className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold">
              Pick real template ({stats.totalTemplates})
            </Button>
          </Link>
          <Link href="/import">
            <Button variant="secondary" className="bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-0">
              Reuse other poster
            </Button>
          </Link>
        </div>
      </div>

      {/* Real Database Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
        {statCards.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:border-yellow-400 hover:shadow-md transition-all h-full">
              <CardContent className="p-4 flex flex-col justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-yellow-400">
                  <stat.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-zinc-900">
                    {loading ? <Loader2 className="h-5 w-5 animate-spin text-zinc-400" /> : stat.value}
                  </p>
                  <p className="text-xs text-zinc-500">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Recently edited posters */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-zinc-900">Recently edited posters</h2>
                <Link
                  href="/posters"
                  className="text-sm text-zinc-900 hover:text-yellow-600 font-medium flex items-center"
                >
                  View all <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </div>
              {loading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 rounded-lg bg-zinc-100 animate-pulse" />
                  ))}
                </div>
              ) : recentEdited.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-zinc-500 mb-4">No posters yet. Create your first Midnight Cravings poster.</p>
                  <Link href="/posters/new">
                    <Button className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold">
                      Create poster
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {recentEdited.map((p) => (
                    <Link
                      key={p.id}
                      href={`/posters/${p.id}/edit`}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 hover:border-yellow-400 hover:bg-yellow-50/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">{p.title}</p>
                        <p className="text-xs text-zinc-500">
                          Updated {timeAgo(p.updated_at)}
                          {p.last_edited_by_name ? ` by ${p.last_edited_by_name}` : ''} · {p.width}×{p.height}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={
                          p.status === 'final'
                            ? 'bg-emerald-100 text-emerald-800 border-0'
                            : 'bg-amber-100 text-amber-800 border-0'
                        }
                      >
                        {p.status}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recently created posters & templates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardContent className="p-6">
                <h2 className="font-semibold text-zinc-900 mb-3">Recently created</h2>
                {recentCreated.length === 0 ? (
                  <p className="text-sm text-zinc-500">No created posters yet.</p>
                ) : (
                  <div className="space-y-2">
                    {recentCreated.map((p) => (
                      <Link
                        key={p.id}
                        href={`/posters/${p.id}/edit`}
                        className="block rounded-lg border border-zinc-200 px-3 py-2 hover:border-yellow-400 transition-colors"
                      >
                        <p className="text-sm font-medium text-zinc-900 truncate">{p.title}</p>
                        <p className="text-xs text-zinc-500">
                          Created {timeAgo(p.created_at)}
                          {p.created_by_name ? ` by ${p.created_by_name}` : ''}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-zinc-900">Featured templates</h2>
                  <Link href="/templates" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                    All templates
                  </Link>
                </div>
                {templates.length === 0 ? (
                  <p className="text-sm text-zinc-500">Open Templates to load starter designs.</p>
                ) : (
                  <div className="space-y-2">
                    {templates.map((t) => (
                      <Link
                        key={t.id}
                        href="/templates"
                        className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 hover:border-yellow-400 transition-colors"
                      >
                        <span className="text-sm font-medium text-zinc-900 truncate">{t.name}</span>
                        <Badge variant="outline" className="text-[11px] shrink-0">
                          {t.category}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Activity feed */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-zinc-900">Recent activity</h2>
              <Link href="/history" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                Full log
              </Link>
            </div>
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-10 rounded-lg bg-zinc-100 animate-pulse" />
                ))}
              </div>
            ) : activity.length === 0 ? (
              <p className="text-sm text-zinc-500">No activity recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {activity.map((a) => (
                  <div key={a.id} className="flex gap-3 text-sm">
                    <div className="mt-1.5 h-2 w-2 rounded-full bg-yellow-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-zinc-800 leading-snug">
                        <span className="font-medium">{a.profile?.name ?? 'Team'}</span>{' '}
                        {a.action} {a.entity_type}{' '}
                        {a.entity_name && <span className="font-medium">{a.entity_name}</span>}
                      </p>
                      <p className="text-xs text-zinc-400">{timeAgo(a.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
