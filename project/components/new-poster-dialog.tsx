'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-mongo';
import type { TemplateRow } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

const PRESET_SIZES = [
  { label: 'Portrait post (4:5)', width: 1080, height: 1350 },
  { label: 'Square (1:1)', width: 1080, height: 1080 },
  { label: 'Story / Flyer (9:16)', width: 1080, height: 1920 },
  { label: 'Landscape Banner (16:9)', width: 1920, height: 1080 },
];

export function NewPosterDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [tab, setTab] = useState<'template' | 'blank'>('template');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [title, setTitle] = useState('Midnight Cravings Promo');
  const [presetIdx, setPresetIdx] = useState(0);
  const [customW, setCustomW] = useState<number | null>(null);
  const [customH, setCustomH] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    fetch('/api/templates', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates ?? []))
      .catch(() => {});
  }, [open]);

  const width = customW ?? PRESET_SIZES[presetIdx]?.width ?? 1080;
  const height = customH ?? PRESET_SIZES[presetIdx]?.height ?? 1350;

  async function create(template: TemplateRow | null) {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Untitled poster',
          width: template ? template.width : width,
          height: template ? template.height : height,
          templateId: template?.id ?? null,
          layout: template ? template.layout : { backgroundColor: '#09090B', elements: [] },
        }),
      });
      const data = await res.json();
      setBusy(false);
      if (res.status === 401) {
        await refreshProfile();
        onClose();
        router.replace('/login');
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not create poster.');
        return;
      }
      onClose();
      router.push(`/posters/${data.poster.id}/edit`);
    } catch {
      setBusy(false);
      setErrorMsg('Network error while creating poster.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Poster</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 pb-2">
          <label htmlFor="new-poster-title" className="text-sm font-medium text-zinc-700">Poster title</label>
          <Input id="new-poster-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          {errorMsg && (
            <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {errorMsg}
            </p>
          )}
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'template' | 'blank')}>
          <TabsList>
            <TabsTrigger value="template">Start from template</TabsTrigger>
            <TabsTrigger value="blank">Custom blank canvas</TabsTrigger>
          </TabsList>
          <div className="pt-4">
            {tab === 'template' ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => void create(t)}
                    disabled={busy}
                    className="text-left rounded-xl border border-zinc-200 p-3 hover:border-yellow-400 transition-colors"
                  >
                    <p className="font-semibold text-sm text-zinc-900 truncate">{t.name}</p>
                    <p className="text-xs text-zinc-500 mt-1">{t.category}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{t.width}×{t.height} px</p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_SIZES.map((s, i) => (
                    <button
                      key={s.label}
                      onClick={() => {
                        setPresetIdx(i);
                        setCustomW(null);
                        setCustomH(null);
                      }}
                      className={`rounded-lg border px-4 py-3 text-sm text-left ${
                        presetIdx === i && customW === null
                          ? 'border-yellow-500 bg-yellow-50 font-semibold text-zinc-900'
                          : 'border-zinc-200 text-zinc-700'
                      }`}
                    >
                      {s.label}
                      <span className="block text-xs text-zinc-400 font-normal">
                        {s.width} × {s.height} px
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-sm text-zinc-600">
                  Custom dimensions (px):
                  <Input
                    type="number"
                    className="w-28"
                    placeholder="Width"
                    value={customW ?? ''}
                    onChange={(e) => setCustomW(parseInt(e.target.value) || null)}
                  />
                  ×
                  <Input
                    type="number"
                    className="w-28"
                    placeholder="Height"
                    value={customH ?? ''}
                    onChange={(e) => setCustomH(parseInt(e.target.value) || null)}
                  />
                </div>
                <Button
                  onClick={() => void create(null)}
                  disabled={busy || width < 100 || height < 100}
                  className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Create ${width}×${height} poster`}
                </Button>
              </div>
            )}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
