'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { uploadToMedia } from '@/lib/activity';
import { docFromLayout } from '@/lib/canvas';
import { renderDocToDataUrl } from '@/lib/render';
import { TEMPLATE_CATEGORIES } from '@/lib/templates-seed';
import type { TemplateRow } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Search,
  Star,
  Plus,
  Pencil,
  Copy,
  Trash2,
  Loader2,
  Upload,
  Wand2,
} from 'lucide-react';

function TemplatePreview({ template }: { template: TemplateRow }) {
  // Use saved data: snapshot if edited in studio; otherwise lazily render crisp 480px WebP preview once near viewport.
  const hasSavedCanvasThumb = Boolean(template.preview_url && template.preview_url.startsWith('data:'));
  const [thumb, setThumb] = useState<string | null>(
    hasSavedCanvasThumb ? template.preview_url || null : null
  );
  const [inView, setInView] = useState(hasSavedCanvasThumb);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (hasSavedCanvasThumb || inView) return;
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
  }, [hasSavedCanvasThumb, inView]);

  useEffect(() => {
    if (hasSavedCanvasThumb && template.preview_url) {
      setThumb(template.preview_url);
      return;
    }
    if (!inView) return;
    let cancelled = false;
    (async () => {
      try {
        const cacheKey = `tpl:${template.id}:v${template.version || 1}:${template.updated_at || ''}`;
        const url = await renderDocToDataUrl(
          docFromLayout(template.layout),
          template.width,
          template.height,
          template.layout?.backgroundColor || '#09090B',
          480,
          'webp',
          cacheKey
        );
        if (!cancelled) setThumb(url);
      } catch {
        if (!cancelled) setThumb(template.preview_url || null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [template, hasSavedCanvasThumb, inView]);

  return (
    <div ref={hostRef} className="aspect-[4/5] bg-zinc-950 relative overflow-hidden flex items-center justify-center">
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt={`${template.name} template preview`}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
          {inView ? 'Rendering preview...' : 'Loading...'}
        </div>
      )}
    </div>
  );
}

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(TEMPLATE_CATEGORIES[0]);
  const [newWidth, setNewWidth] = useState(1080);
  const [newHeight, setNewHeight] = useState(1350);
  const [flatImageUrl, setFlatImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [usingTemplateId, setUsingTemplateId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (favoritesOnly) params.set('favorites', 'true');
      const res = await fetch(`/api/templates?${params.toString()}`, { cache: 'no-store', signal });
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates ?? []);
      }
      setLoading(false);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setLoading(false);
    }
  }, [category, debouncedSearch, favoritesOnly]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function openTemplateInEditor(tpl: TemplateRow) {
    if (usingTemplateId) return;
    setUsingTemplateId(tpl.id);
    setActionError(null);
    try {
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${tpl.name} Poster`,
          width: tpl.width,
          height: tpl.height,
          backgroundColor: tpl.layout?.backgroundColor || '#09090B',
          templateId: tpl.id,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/posters/${data.poster.id}/edit`);
      } else {
        const err = await res.json().catch(() => ({}));
        setActionError(err.error || 'Could not create poster from template.');
      }
    } catch {
      setActionError('Network error while opening template.');
    } finally {
      setUsingTemplateId(null);
    }
  }

  async function toggleFavorite(tpl: TemplateRow) {
    await fetch(`/api/templates/${tpl.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_favorite' }),
    });
    await load();
  }

  async function duplicateTemplate(tpl: TemplateRow) {
    await fetch(`/api/templates/${tpl.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate' }),
    });
    await load();
  }

  async function deleteTemplate(tpl: TemplateRow) {
    if (!window.confirm(`Move template "${tpl.name}" to Trash?`)) return;
    await fetch(`/api/templates/${tpl.id}`, { method: 'DELETE' });
    await load();
  }

  async function handleFlatUpload(file: File) {
    const res = await uploadToMedia(file, 'templates', file.name);
    if (res.error || !res.url) {
      window.alert(res.error || 'Upload failed.');
      return;
    }
    setFlatImageUrl(res.url);
    if (res.width && res.height) {
      setNewWidth(res.width);
      setNewHeight(res.height);
    }
  }

  async function createTemplate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const layout = flatImageUrl
      ? {
          backgroundColor: '#09090B',
          elements: [
            {
              id: 'flat-bg',
              name: 'Flat Template Image',
              roleTag: 'background',
              type: 'image',
              x: 0,
              y: 0,
              width: newWidth,
              height: newHeight,
              src: flatImageUrl,
              fit: 'cover',
              rotation: 0,
              opacity: 1,
              locked: true,
              visible: true,
            },
            {
              id: 'editable-heading',
              name: 'Editable Headline Region',
              roleTag: 'heading',
              type: 'text',
              x: Math.round(newWidth * 0.08),
              y: Math.round(newHeight * 0.08),
              width: Math.round(newWidth * 0.84),
              height: 90,
              text: 'EDIT HEADLINE HERE',
              fontSize: 56,
              fontFamily: 'Montserrat, sans-serif',
              fontWeight: 800,
              color: '#FACC15',
              align: 'center',
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
            },
          ],
        }
      : { backgroundColor: '#09090B', elements: [] };

    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName,
        category: newCategory,
        width: newWidth,
        height: newHeight,
        layout,
        isFlatTemplate: Boolean(flatImageUrl),
        sourceImageUrl: flatImageUrl,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      window.alert(data.error || 'Could not create template.');
      return;
    }
    setUploadOpen(false);
    router.push(`/templates/${data.template.id}/edit`);
  }

  return (
    <AppShell>
      <PageHeader
        title="Template Library"
        description="Structured editable templates shared across Admins and Client Managers immediately upon upload."
        action={
          <Button
            onClick={() => setUploadOpen(true)}
            className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
          >
            <Plus className="h-4 w-4 mr-2" /> Upload / Create template
          </Button>
        }
      />

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <Input
            aria-label="Search templates"
            placeholder="Search templates..."
            className="pl-9 bg-white"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger aria-label="Filter by template category" className="w-56 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {TEMPLATE_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant={favoritesOnly ? 'default' : 'outline'}
          onClick={() => setFavoritesOnly((v) => !v)}
          aria-pressed={favoritesOnly}
          className={favoritesOnly ? 'bg-zinc-950 text-yellow-400' : 'bg-white'}
        >
          <Star aria-hidden="true" className="h-4 w-4 mr-1.5" /> Favorites
        </Button>
      </div>

      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {loading ? (
        <div aria-busy="true" aria-label="Loading templates" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-xl bg-zinc-200 aspect-[4/5] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {templates.map((tpl) => (
            <Card key={tpl.id} className="overflow-hidden flex flex-col">
              <div className="relative group">
                <button
                  type="button"
                  onClick={() => void openTemplateInEditor(tpl)}
                  aria-label={`Use template ${tpl.name} in Poster Editor`}
                  className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  <TemplatePreview template={tpl} />
                </button>
                {usingTemplateId === tpl.id && (
                  <div role="status" className="absolute inset-0 bg-zinc-950/75 flex items-center justify-center text-yellow-400 text-xs font-semibold">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" /> Opening...
                  </div>
                )}
                <Badge className="absolute top-2 left-2 bg-zinc-950/90 text-yellow-400 border-0 text-[11px] pointer-events-none">
                  {tpl.category}
                </Badge>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleFavorite(tpl);
                  }}
                  className="absolute top-2 right-2 rounded-full p-1.5 bg-zinc-950/80 text-white hover:text-yellow-400"
                  aria-label={tpl.is_favorite ? `Remove ${tpl.name} from favorites` : `Favorite ${tpl.name}`}
                  aria-pressed={Boolean(tpl.is_favorite)}
                  title="Favorite template"
                >
                  <Star aria-hidden="true" className={`h-4 w-4 ${tpl.is_favorite ? 'fill-yellow-400 text-yellow-400' : ''}`} />
                </button>
              </div>
              <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="font-semibold text-zinc-900 truncate">{tpl.name}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {tpl.width}×{tpl.height} px · v{tpl.version || 1}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    disabled={usingTemplateId === tpl.id}
                    onClick={() => void openTemplateInEditor(tpl)}
                    className="flex-1 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                  >
                    {usingTemplateId === tpl.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    ) : (
                      <Wand2 aria-hidden="true" className="h-3.5 w-3.5 mr-1" />
                    )}
                    Use
                  </Button>
                  <Link href={`/templates/${tpl.id}/edit`} aria-label={`Edit template ${tpl.name}`}>
                    <Button size="sm" variant="outline" aria-label={`Edit template ${tpl.name}`} title="Edit template">
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => void duplicateTemplate(tpl)} aria-label={`Duplicate template ${tpl.name}`} title="Duplicate">
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => void deleteTemplate(tpl)} aria-label={`Move ${tpl.name} to trash`} title="Move to trash">
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload or Create Template</DialogTitle>
          </DialogHeader>
          <form onSubmit={createTemplate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Template name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Friday Burger Madness" required />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={newCategory} onValueChange={setNewCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Width (px)</Label>
                <Input type="number" value={newWidth} onChange={(e) => setNewWidth(parseInt(e.target.value) || 1080)} />
              </div>
              <div className="space-y-1">
                <Label>Height (px)</Label>
                <Input type="number" value={newHeight} onChange={(e) => setNewHeight(parseInt(e.target.value) || 1350)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Optional flat background image (convert to editable regions in editor)</Label>
              <input
                id="tpl-flat-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFlatUpload(f);
                  e.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById('tpl-flat-upload')?.click()}
                className="w-full"
              >
                <Upload className="h-4 w-4 mr-2" />
                {flatImageUrl ? 'Flat image attached ✓' : 'Upload base image (optional)'}
              </Button>
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create & open template editor'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
