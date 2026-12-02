'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { NewPosterDialog } from '@/components/new-poster-dialog';
import { docFromLayout } from '@/lib/canvas';
import { renderDocToDataUrl } from '@/lib/render';
import type { PosterRow } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Search,
  MoreVertical,
  Copy,
  Trash2,
  Pencil,
  Loader2,
  FilePlus2,
  CalendarClock,
  Download,
  CheckCircle2,
  Archive,
} from 'lucide-react';

function PosterPreview({ poster }: { poster: PosterRow }) {
  const [thumb, setThumb] = useState<string | null>(poster.preview_url || null);
  const [inView, setInView] = useState(Boolean(poster.preview_url));
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (poster.preview_url || inView) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [poster.preview_url, inView]);

  useEffect(() => {
    if (poster.preview_url) {
      setThumb(poster.preview_url);
      return;
    }
    if (!inView) return;
    let cancelled = false;
    (async () => {
      try {
        const cacheKey = `poster:${poster.id}:v${poster.version || 1}:${poster.updated_at || ''}`;
        const url = await renderDocToDataUrl(
          docFromLayout(poster.layout),
          poster.width,
          poster.height,
          poster.background_color || '#09090B',
          480,
          'webp',
          cacheKey
        );
        if (!cancelled) setThumb(url);
      } catch {
        if (!cancelled) setThumb(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [poster, inView]);

  return (
    <div ref={hostRef} className="aspect-[4/5] bg-zinc-950 relative overflow-hidden flex items-center justify-center">
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt={`${poster.title} poster preview`}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-zinc-500" />
        </div>
      )}
    </div>
  );
}

export default function PostersPage() {
  const router = useRouter();
  const [posters, setPosters] = useState<PosterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'draft' | 'final'>('all');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'createdAt'>('updatedAt');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('status', filter);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      params.set('sort', sortBy);
      const res = await fetch(`/api/posters?${params.toString()}`, { cache: 'no-store', signal });
      if (res.ok) {
        const data = await res.json();
        setPosters(data.posters ?? []);
      }
      setLoading(false);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setLoading(false);
    }
  }, [filter, debouncedSearch, sortBy]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function bulkZipExport() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const picked = posters.filter((p) => selectedIds.includes(p.id));
      const files = await Promise.all(
        picked.map(async (p) => {
          const dataUrl = await renderDocToDataUrl(
            docFromLayout(p.layout),
            p.width,
            p.height,
            p.background_color || '#09090B',
            p.width,
            'png'
          );
          return { posterId: p.id, fileName: p.title, dataUrl };
        })
      );
      const res = await fetch('/api/posters/bulk-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files, format: 'png', scale: 1 }),
      });
      if (!res.ok) {
        window.alert('Bulk ZIP export failed.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `midnight-cravings-posters-${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  }

  async function duplicatePoster(id: string) {
    const res = await fetch(`/api/posters/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      router.push(`/posters/${data.poster.id}/edit`);
    } else {
      window.alert('Could not duplicate poster.');
    }
  }

  async function toggleStatus(p: PosterRow) {
    const next = p.status === 'draft' ? 'final' : 'draft';
    await fetch(`/api/posters/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    await load();
  }

  async function moveToTrash(p: PosterRow) {
    if (!window.confirm(`Move "${p.title}" to Trash? It can be restored within 30 days.`)) return;
    await fetch(`/api/posters/${p.id}`, { method: 'DELETE' });
    await load();
  }

  async function downloadPng(p: PosterRow) {
    const { exportDoc } = await import('@/lib/render');
    await exportDoc(docFromLayout(p.layout), p.width, p.height, p.background_color || '#09090B', 'png', p.title);
  }

  return (
    <AppShell>
      <PageHeader
        title="Posters"
        description="Shared Midnight Cravings posters — Draft and Final posters remain editable by all team members."
        action={
          <>
            {selectedIds.length > 0 && (
              <Button
                variant="outline"
                onClick={bulkZipExport}
                disabled={bulkBusy}
              >
                {bulkBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Archive className="h-4 w-4 mr-2" />}
                Export {selectedIds.length} as ZIP
              </Button>
            )}
            <Button
              onClick={() => setDialogOpen(true)}
              className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              <FilePlus2 className="h-4 w-4 mr-2" /> New poster
            </Button>
          </>
        }
      />

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <Input
            aria-label="Search posters"
            placeholder="Search posters..."
            className="pl-9 bg-white"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as 'all' | 'draft' | 'final')}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="draft">Drafts</TabsTrigger>
            <TabsTrigger value="final">Final</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'updatedAt' | 'createdAt')}>
          <SelectTrigger aria-label="Sort posters" className="w-44 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="updatedAt">Sort: Last modified</SelectItem>
            <SelectItem value="createdAt">Sort: Created date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div aria-busy="true" aria-label="Loading posters" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-xl bg-zinc-200 aspect-[4/5] animate-pulse" />
          ))}
        </div>
      ) : posters.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-zinc-500 mb-4">No posters found. Create a poster or import a reference design.</p>
            <Button
              onClick={() => setDialogOpen(true)}
              className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              <FilePlus2 aria-hidden="true" className="h-4 w-4 mr-2" /> New poster
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {posters.map((p) => {
            const checked = selectedIds.includes(p.id);
            return (
              <Card key={p.id} className={`overflow-hidden transition-all ${checked ? 'ring-2 ring-yellow-400' : ''}`}>
                <div className="relative">
                  <Link href={`/posters/${p.id}/edit`} aria-label={`Edit poster ${p.title}`}>
                    <PosterPreview poster={p} />
                  </Link>
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(p.id)}
                      aria-label={`Select ${p.title} for bulk ZIP export`}
                      className="h-4 w-4 accent-yellow-400 cursor-pointer rounded"
                      title="Select for bulk ZIP export"
                    />
                    <Badge
                      className={
                        p.status === 'final'
                          ? 'bg-emerald-500 text-white border-0'
                          : 'bg-zinc-900/85 text-yellow-400 border-0'
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <div className="absolute top-2 right-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Actions for ${p.title}`}
                          className="h-8 w-8 bg-white/90 backdrop-blur"
                        >
                          <MoreVertical aria-hidden="true" className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem asChild>
                          <Link href={`/posters/${p.id}/edit`} className="cursor-pointer">
                            <Pencil className="h-4 w-4 mr-2" /> Edit in Studio
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void duplicatePoster(p.id)} className="cursor-pointer">
                          <Copy className="h-4 w-4 mr-2" /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void downloadPng(p)} className="cursor-pointer">
                          <Download className="h-4 w-4 mr-2" /> Download PNG
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void toggleStatus(p)} className="cursor-pointer">
                          <CheckCircle2 className="h-4 w-4 mr-2" />
                          {p.status === 'draft' ? 'Mark as final' : 'Move back to draft'}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => void moveToTrash(p)}
                          className="cursor-pointer text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Move to trash
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {p.publish_at && new Date(p.publish_at) > new Date() && (
                    <Badge className="absolute bottom-2 left-2 bg-zinc-950/90 text-yellow-400 border-0">
                      <CalendarClock className="h-3 w-3 mr-1" />
                      {new Date(p.publish_at).toLocaleDateString()}
                    </Badge>
                  )}
                </div>
                <CardContent className="p-4">
                  <Link href={`/posters/${p.id}/edit`}>
                    <p className="font-semibold text-zinc-900 truncate hover:text-yellow-600">{p.title}</p>
                  </Link>
                  <p className="text-xs text-zinc-500 mt-1">
                    {p.last_edited_by_name ? `Edited by ${p.last_edited_by_name}` : 'Shared poster'} · {new Date(p.updated_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <NewPosterDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </AppShell>
  );
}
