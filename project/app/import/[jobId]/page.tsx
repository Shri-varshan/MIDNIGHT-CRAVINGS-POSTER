'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { uploadToMedia } from '@/lib/activity';
import type { AiAnalysisJobRow, DetectedTextRegion, ElementRoleTag, FoodImage } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Loader2,
  AlertTriangle,
  Wand2,
  RefreshCw,
  Upload,
  Library,
  Plus,
  Trash2,
  Eraser,
  Undo2,
} from 'lucide-react';

export default function AiReviewPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId as string;

  const [job, setJob] = useState<AiAnalysisJobRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [ocrItems, setOcrItems] = useState<DetectedTextRegion[]>([]);
  const [posterTitle, setPosterTitle] = useState('Midnight Cravings AI Poster');
  const [useOriginalBg, setUseOriginalBg] = useState(false);
  const [inpaintBusy, setInpaintBusy] = useState(false);
  const [buildBusy, setBuildBusy] = useState(false);

  // Selective promotional content replacement controls
  const [replaceFlags, setReplaceFlags] = useState({
    dishName: true,
    price: true,
    offer: true,
    description: false,
    foodImage: false,
  });
  const [replacements, setReplacements] = useState({
    dishName: '',
    price: '',
    offer: '',
    description: '',
    foodImageUrl: '',
    foodImageId: '',
  });

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [foodImages, setFoodImages] = useState<FoodImage[]>([]);

  // Interactive drag-to-erase mask boxes on Reconstructed Background
  const bgBoxRef = useRef<HTMLDivElement | null>(null);
  const [eraseBoxes, setEraseBoxes] = useState<Array<{ x: number; y: number; width: number; height: number }>>([]);
  const [dragRect, setDragRect] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);

  const loadJob = useCallback(async () => {
    const res = await fetch(`/api/ai/jobs/${jobId}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setJob(data.job);
      setOcrItems(data.job.ocr_results ?? []);
    }
    setLoading(false);
  }, [jobId]);

  useEffect(() => {
    void loadJob();
    fetch('/api/food-images', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setFoodImages(d.images ?? []))
      .catch(() => {});
  }, [loadJob]);

  function updateOcrItem(idx: number, patch: Partial<DetectedTextRegion>) {
    setOcrItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  function addManualTextRegion() {
    const w = job?.width || 1080;
    const h = job?.height || 1350;
    setOcrItems((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}`,
        text: 'New Promotional Text',
        bbox: [Math.round(w * 0.1), Math.round(h * 0.5), Math.round(w * 0.7), 60],
        confidence: 1,
        orientation: 0,
        reading_order: prev.length,
        category: 'dish_name',
        is_branding: false,
        font_size_est: 44,
        color_hex: '#FFFFFF',
        align: 'left',
      },
    ]);
  }

  async function rerunInpainting(overrideBoxes?: Array<{ x: number; y: number; width: number; height: number }>) {
    if (!job) return;
    setInpaintBusy(true);
    const ocrMasks = ocrItems
      .filter((i) => i.is_branding || i.confidence >= 0.35)
      .map((i) => ({ x: i.bbox[0], y: i.bbox[1], width: i.bbox[2], height: i.bbox[3] }));
    const drawn = overrideBoxes ?? eraseBoxes;
    const masks = [...ocrMasks, ...drawn];

    const res = await fetch(`/api/ai/jobs/${job.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 're_inpaint', masks }),
    });
    const data = await res.json();
    setInpaintBusy(false);
    if (res.ok && data.inpainted_url) {
      setJob((prev) => (prev ? { ...prev, inpainted_url: data.inpainted_url } : prev));
    } else {
      window.alert(data.error || 'Could not re-run background reconstruction.');
    }
  }

  async function uploadReplacementFood(file: File) {
    const up = await uploadToMedia(file, 'posters', file.name);
    if (up.error || !up.url) {
      window.alert(up.error || 'Upload failed.');
      return;
    }
    setReplaceFlags((f) => ({ ...f, foodImage: true }));
    setReplacements((r) => ({ ...r, foodImageUrl: up.url!, foodImageId: '' }));
  }

  async function buildEditablePoster() {
    if (!job) return;
    setBuildBusy(true);
    const res = await fetch(`/api/ai/jobs/${job.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'build_poster',
        title: posterTitle,
        useOriginalAsBackground: useOriginalBg,
        ocrResults: ocrItems,
        regions: job.regions,
        replace: replaceFlags,
        replacements,
      }),
    });
    const data = await res.json();
    setBuildBusy(false);
    if (!res.ok) {
      window.alert(data.error || 'Failed to build editable poster.');
      return;
    }
    router.push(`/posters/${data.posterId}/edit`);
  }

  if (loading || !job) {
    return (
      <AppShell>
        <div className="py-32 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-yellow-500" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        title="Review AI Analysis & Selective Replacement"
        description="Verify detected layers, adjust regions, review automatic Midnight Cravings branding swap, and choose which promotional items to replace."
        action={
          <Button
            onClick={buildEditablePoster}
            disabled={buildBusy}
            className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
          >
            {buildBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Wand2 className="h-4 w-4 mr-2" />}
            Create editable poster
          </Button>
        }
      />

      {job.warnings && job.warnings.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-1 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Analysis Confidence Notice
          </div>
          {job.warnings.map((w, idx) => (
            <p key={idx} className="text-xs text-amber-900">{w}</p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Visual Comparison */}
        <Card className="lg:col-span-2">
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase text-zinc-500">Original Immutable Reference</p>
                <div className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={job.original_url} alt="Original poster" className="w-full h-auto" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-xs font-semibold uppercase text-zinc-500">Reconstructed Background</p>
                  <div className="flex items-center gap-1">
                    {eraseBoxes.length > 0 && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => setEraseBoxes((prev) => prev.slice(0, -1))}
                          title="Undo last erase box"
                        >
                          <Undo2 className="h-3 w-3 mr-1" /> Undo
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-red-600"
                          onClick={() => {
                            setEraseBoxes([]);
                            void rerunInpainting([]);
                          }}
                          title="Clear all drawn erase boxes"
                        >
                          Clear
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant={eraseBoxes.length > 0 ? 'default' : 'outline'}
                      className={`h-7 text-xs ${eraseBoxes.length > 0 ? 'bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold' : ''}`}
                      onClick={() => void rerunInpainting()}
                      disabled={inpaintBusy}
                    >
                      {inpaintBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : eraseBoxes.length > 0 ? (
                        <Eraser className="h-3 w-3 mr-1" />
                      ) : (
                        <RefreshCw className="h-3 w-3 mr-1" />
                      )}
                      {eraseBoxes.length > 0 ? `Erase Drawn Areas (${eraseBoxes.length})` : 'Re-inpaint masks'}
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Drag boxes over old dish names, prices ($8), or logos below, then click <strong>Erase Drawn Areas</strong>.
                </p>
                <div
                  ref={bgBoxRef}
                  className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-950 relative select-none touch-none cursor-crosshair"
                  onPointerDown={(e) => {
                    const rect = bgBoxRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const sx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                    const sy = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragRect({ startX: sx, startY: sy, curX: sx, curY: sy });
                  }}
                  onPointerMove={(e) => {
                    if (!dragRect) return;
                    const rect = bgBoxRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const cx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                    const cy = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
                    setDragRect((prev) => (prev ? { ...prev, curX: cx, curY: cy } : null));
                  }}
                  onPointerUp={() => {
                    if (!dragRect) return;
                    const rect = bgBoxRef.current?.getBoundingClientRect();
                    if (rect && rect.width > 0 && rect.height > 0) {
                      const left = Math.min(dragRect.startX, dragRect.curX);
                      const top = Math.min(dragRect.startY, dragRect.curY);
                      const w = Math.abs(dragRect.curX - dragRect.startX);
                      const h = Math.abs(dragRect.curY - dragRect.startY);
                      if (w >= 8 && h >= 8) {
                        const natW = job.width || rect.width;
                        const natH = job.height || rect.height;
                        setEraseBoxes((prev) => [
                          ...prev,
                          {
                            x: Math.round((left / rect.width) * natW),
                            y: Math.round((top / rect.height) * natH),
                            width: Math.round((w / rect.width) * natW),
                            height: Math.round((h / rect.height) * natH),
                          },
                        ]);
                      }
                    }
                    setDragRect(null);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={job.inpainted_url || job.original_url}
                    alt="Inpainted background"
                    draggable={false}
                    className="w-full h-auto block pointer-events-none"
                  />
                  {eraseBoxes.map((b, i) => (
                    <div
                      key={i}
                      style={{
                        left: `${(b.x / (job.width || 1)) * 100}%`,
                        top: `${(b.y / (job.height || 1)) * 100}%`,
                        width: `${(b.width / (job.width || 1)) * 100}%`,
                        height: `${(b.height / (job.height || 1)) * 100}%`,
                      }}
                      className="absolute border-2 border-dashed border-yellow-400 bg-yellow-400/20 pointer-events-none"
                    >
                      <span className="absolute -top-4 left-0 bg-zinc-950 text-yellow-400 text-[10px] font-bold px-1 rounded">
                        #{i + 1}
                      </span>
                    </div>
                  ))}
                  {dragRect && (
                    <div
                      style={{
                        left: `${Math.min(dragRect.startX, dragRect.curX)}px`,
                        top: `${Math.min(dragRect.startY, dragRect.curY)}px`,
                        width: `${Math.abs(dragRect.curX - dragRect.startX)}px`,
                        height: `${Math.abs(dragRect.curY - dragRect.startY)}px`,
                      }}
                      className="absolute border-2 border-yellow-300 bg-yellow-300/25 pointer-events-none"
                    />
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-600 pt-1">
                  <input
                    type="checkbox"
                    checked={useOriginalBg}
                    onChange={(e) => setUseOriginalBg(e.target.checked)}
                  />
                  Recover &amp; use original image instead of inpainted background
                </label>
              </div>
            </div>

            {/* Detected Text & Bounding Box Review */}
            <div className="pt-4 border-t border-zinc-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-zinc-900">Detected Text & Region Confidence ({ocrItems.length})</h3>
                <Button size="sm" variant="outline" onClick={addManualTextRegion}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add text region
                </Button>
              </div>

              <div className="space-y-2">
                {ocrItems.map((item, idx) => (
                  <div key={item.id} className="rounded-lg border border-zinc-200 p-3 space-y-2 bg-zinc-50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant={item.confidence < 0.5 ? 'destructive' : 'secondary'} className="text-[11px]">
                          {Math.round(item.confidence * 100)}% conf
                        </Badge>
                        {item.is_branding && (
                          <Badge className="bg-zinc-950 text-yellow-400 text-[11px]">Auto-replaced branding</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          value={item.category}
                          onValueChange={(v) =>
                            updateOcrItem(idx, {
                              category: v as ElementRoleTag,
                              is_branding: v === 'brand_name' || v === 'brand_contact',
                            })
                          }
                        >
                          <SelectTrigger className="h-7 w-40 text-xs bg-white"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="heading">Heading</SelectItem>
                            <SelectItem value="dish_name">Dish Name</SelectItem>
                            <SelectItem value="price">Price</SelectItem>
                            <SelectItem value="offer">Offer / Discount</SelectItem>
                            <SelectItem value="description">Description</SelectItem>
                            <SelectItem value="brand_name">Old Brand Name</SelectItem>
                            <SelectItem value="brand_contact">Old Contact</SelectItem>
                            <SelectItem value="general">General</SelectItem>
                          </SelectContent>
                        </Select>
                        <button
                          onClick={() => setOcrItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <Input
                      value={item.text}
                      placeholder="Enter or correct recognized text..."
                      className="bg-white text-sm"
                      onChange={(e) => updateOcrItem(idx, { text: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Selective Promotional Replacement & Midnight Cravings Branding */}
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label>New Poster Title</Label>
              <Input value={posterTitle} onChange={(e) => setPosterTitle(e.target.value)} />
            </div>

            <div className="rounded-xl bg-zinc-950 text-white p-4 space-y-1">
              <p className="text-xs font-semibold text-yellow-400 uppercase">Automatic Branding Replacement</p>
              <p className="text-xs text-zinc-300">
                Midnight Cravings name, logo, colors, and contact footer from Branding settings are automatically injected.
              </p>
            </div>

            <div className="space-y-3 pt-2 border-t border-zinc-200">
              <h3 className="font-semibold text-zinc-900 text-sm">Selective Promotional Replacement</h3>
              <p className="text-xs text-zinc-500">
                Check only the promotional elements you want to replace; unchecked items stay unchanged.
              </p>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={replaceFlags.dishName}
                    onChange={(e) => setReplaceFlags((f) => ({ ...f, dishName: e.target.checked }))}
                  />
                  Replace dish name
                </label>
                {replaceFlags.dishName && (
                  <Input
                    placeholder="e.g. Loaded Smokehouse Burger"
                    value={replacements.dishName}
                    onChange={(e) => setReplacements((r) => ({ ...r, dishName: e.target.value }))}
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={replaceFlags.price}
                    onChange={(e) => setReplaceFlags((f) => ({ ...f, price: e.target.checked }))}
                  />
                  Replace price
                </label>
                {replaceFlags.price && (
                  <Input
                    placeholder="e.g. ₹199"
                    value={replacements.price}
                    onChange={(e) => setReplacements((r) => ({ ...r, price: e.target.value }))}
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={replaceFlags.offer}
                    onChange={(e) => setReplaceFlags((f) => ({ ...f, offer: e.target.checked }))}
                  />
                  Replace offer / discount
                </label>
                {replaceFlags.offer && (
                  <Input
                    placeholder="e.g. Buy 1 Get 1 Free"
                    value={replacements.offer}
                    onChange={(e) => setReplacements((r) => ({ ...r, offer: e.target.value }))}
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={replaceFlags.description}
                    onChange={(e) => setReplaceFlags((f) => ({ ...f, description: e.target.checked }))}
                  />
                  Replace description
                </label>
                {replaceFlags.description && (
                  <Input
                    placeholder="e.g. Served hot with fries & signature dip"
                    value={replacements.description}
                    onChange={(e) => setReplacements((r) => ({ ...r, description: e.target.value }))}
                  />
                )}
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={replaceFlags.foodImage}
                    onChange={(e) => setReplaceFlags((f) => ({ ...f, foodImage: e.target.checked }))}
                  />
                  Replace food photo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    id="ai-replace-food"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadReplacementFood(f);
                      e.target.value = '';
                    }}
                  />
                  <Button size="sm" variant="outline" onClick={() => document.getElementById('ai-replace-food')?.click()}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Device
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setLibraryOpen(true)}>
                    <Library className="h-3.5 w-3.5 mr-1" /> Library
                  </Button>
                </div>
                {replacements.foodImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={replacements.foodImageUrl}
                    alt="Replacement food"
                    className="h-24 w-full object-cover rounded-lg border border-zinc-200"
                  />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pick Replacement Food Photo</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            {foodImages.map((img) => (
              <button
                key={img.id}
                onClick={() => {
                  setReplaceFlags((f) => ({ ...f, foodImage: true }));
                  setReplacements((r) => ({ ...r, foodImageUrl: img.url, foodImageId: img.id }));
                  setLibraryOpen(false);
                }}
                className="rounded-lg border border-zinc-200 overflow-hidden hover:border-yellow-400 text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.name} className="aspect-square w-full object-cover" />
                <p className="truncate text-xs font-medium px-2 py-1">{img.name}</p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
