'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { uploadToMedia } from '@/lib/activity';
import { MENU_CATALOG, MENU_CATEGORIES, type MenuDishItem } from '@/lib/menu-catalog';
import type { FoodImage } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Upload, Trash2, RefreshCw, Loader2, AlertTriangle, UtensilsCrossed, Sparkles } from 'lucide-react';

const FOOD_CATEGORIES = ['General', 'Burgers', 'Pizza', 'Sandwiches', 'Fries & Snacks', 'Drinks & Desserts', 'Combos'];

export default function FoodLibraryPage() {
  const router = useRouter();
  const [images, setImages] = useState<FoodImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [uploadName, setUploadName] = useState('');
  const [uploadCat, setUploadCat] = useState('Burgers');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Full Menu Directory state (189 dishes)
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategory, setMenuCategory] = useState('all');
  const [menuVeg, setMenuVeg] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [creatingDishId, setCreatingDishId] = useState<string | null>(null);

  // Replacement/Delete conflict modal
  const [conflictImg, setConflictImg] = useState<FoodImage | null>(null);
  const [conflictRefs, setConflictRefs] = useState<Array<{ id: string; title: string }>>([]);
  const [replacementId, setReplacementId] = useState<string>('');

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
      const res = await fetch(`/api/food-images?${params.toString()}`, { cache: 'no-store', signal });
      if (res.ok) {
        const data = await res.json();
        setImages(data.images ?? []);
      }
      setLoading(false);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setLoading(false);
    }
  }, [category, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function handleBulkUpload(files: FileList) {
    if (!files.length) return;
    setUploading(true);
    const list = Array.from(files);
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      setUploadProgress(`Uploading ${i + 1} / ${list.length}: ${file.name}`);
      const up = await uploadToMedia(file, 'food', file.name);
      if (up.error || !up.url) continue;
      const autoTitle = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      await fetch('/api/food-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: list.length === 1 && uploadName.trim() ? uploadName.trim() : autoTitle,
          category: uploadCat,
          url: up.url,
          storageKey: up.storageKey,
          mimeType: up.mimeType,
          sizeBytes: up.sizeBytes,
          width: up.width,
          height: up.height,
        }),
      });
    }
    setUploading(false);
    setUploadProgress(null);
    setUploadName('');
    await load();
  }

  async function replaceAssetFile(img: FoodImage, file: File) {
    const up = await uploadToMedia(file, 'food', file.name);
    if (up.error || !up.url) {
      window.alert(up.error || 'Upload failed.');
      return;
    }
    await fetch(`/api/food-images/${img.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: up.url,
        storageKey: up.storageKey,
        mimeType: up.mimeType,
        sizeBytes: up.sizeBytes,
        width: up.width,
        height: up.height,
      }),
    });
    await load();
  }

  async function tryDelete(img: FoodImage) {
    const res = await fetch(`/api/food-images/${img.id}`, { method: 'DELETE' });
    if (res.status === 409) {
      const data = await res.json();
      setConflictImg(img);
      setConflictRefs(data.used_in_posters || []);
      setReplacementId('');
      return;
    }
    if (!res.ok) {
      window.alert('Could not delete food image.');
      return;
    }
    await load();
  }

  async function resolveConflict(force: boolean) {
    if (!conflictImg) return;
    const qs = force
      ? '?force=true'
      : replacementId
      ? `?replaceWithId=${encodeURIComponent(replacementId)}`
      : '';
    if (!qs) return;
    await fetch(`/api/food-images/${conflictImg.id}${qs}`, { method: 'DELETE' });
    setConflictImg(null);
    await load();
  }

  async function createPosterFromDish(dish: MenuDishItem) {
    setCreatingDishId(dish.id);
    try {
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${dish.name} (${dish.price}) Promo`,
          width: 1080,
          height: 1350,
          backgroundColor: '#09090B',
          layout: {
            backgroundColor: '#09090B',
            elements: [
              {
                id: 'brand-bar',
                type: 'text',
                roleTag: 'brand_name',
                name: 'Brand Title',
                x: 80,
                y: 54,
                width: 920,
                height: 54,
                text: 'BB GROUPS · MIDNIGHT CRAVINGS',
                fontSize: 30,
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 800,
                color: '#FACC15',
                align: 'center',
                uppercase: true,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'headline',
                type: 'text',
                roleTag: 'heading',
                name: 'Special Headline',
                x: 80,
                y: 112,
                width: 920,
                height: 110,
                text: dish.category.toUpperCase(),
                fontSize: 72,
                fontFamily: 'Bebas Neue, sans-serif',
                fontWeight: 700,
                color: '#FFFFFF',
                align: 'center',
                uppercase: true,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'dish-ring',
                type: 'shape',
                shape: 'ellipse',
                name: 'Dish Ring',
                x: 225,
                y: 250,
                width: 630,
                height: 630,
                fill: '#18181B',
                stroke: '#FACC15',
                strokeWidth: 8,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'dish-photo',
                type: 'image',
                roleTag: 'food_image',
                name: dish.name,
                x: 245,
                y: 270,
                width: 590,
                height: 590,
                src: dish.imageUrl,
                fit: 'cover',
                maskShape: 'circle',
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'dish-name',
                type: 'text',
                roleTag: 'dish_name',
                name: 'Dish Name',
                x: 80,
                y: 915,
                width: 920,
                height: 90,
                text: dish.name.toUpperCase(),
                fontSize: 54,
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 900,
                color: '#FFFFFF',
                align: 'center',
                uppercase: true,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'price-pill',
                type: 'shape',
                shape: 'rect',
                name: 'Price Badge',
                x: 370,
                y: 1020,
                width: 340,
                height: 92,
                fill: '#FACC15',
                radius: 46,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'price-text',
                type: 'text',
                roleTag: 'price',
                name: 'Dish Price',
                x: 370,
                y: 1034,
                width: 340,
                height: 70,
                text: `NOW AT ${dish.price}`,
                fontSize: 48,
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 900,
                color: '#09090B',
                align: 'center',
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
              {
                id: 'footer-contact',
                type: 'text',
                roleTag: 'brand_contact',
                name: 'Order & Timing Info',
                x: 60,
                y: 1170,
                width: 960,
                height: 110,
                text: 'EVENING 6:00 PM - MORNING 3:00 AM · FREE DELIVERY WITHIN 3KM\nORDER NOW: +91 75500 33109 / 75500 33209 · ZOMATO & SWIGGY',
                fontSize: 24,
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 700,
                color: '#D4D4D8',
                align: 'center',
                lineHeight: 1.4,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
              },
            ],
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/posters/${data.poster.id}/edit`);
      }
    } finally {
      setCreatingDishId(null);
    }
  }

  const filteredMenu = MENU_CATALOG.filter((dish) => {
    if (menuCategory !== 'all' && dish.category !== menuCategory) return false;
    if (menuVeg === 'veg' && !dish.veg) return false;
    if (menuVeg === 'nonveg' && dish.veg) return false;
    if (menuSearch.trim()) {
      const q = menuSearch.trim().toLowerCase();
      if (!dish.name.toLowerCase().includes(q) && !dish.category.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <AppShell>
      <PageHeader
        title="Food Library & Complete Menu"
        description={`Shared Midnight Cravings food photography & all ${MENU_CATALOG.length} restaurant menu dishes with prices.`}
      />

      <Tabs defaultValue="photos" className="space-y-6">
        <TabsList className="bg-white border border-zinc-200 p-1">
          <TabsTrigger value="photos">Food Photo Assets ({images.length})</TabsTrigger>
          <TabsTrigger value="menu" className="gap-1.5">
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Full Restaurant Menu ({MENU_CATALOG.length} Dishes)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="photos" className="space-y-6 mt-0">

      <Card className="mb-6">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-end">
          <div className="flex-1 space-y-1 w-full">
            <Label className="text-xs">Dish / asset name</Label>
            <Input
              placeholder="e.g. Smokehouse Double Burger"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
            />
          </div>
          <div className="w-full md:w-48 space-y-1">
            <Label className="text-xs">Category</Label>
            <Select value={uploadCat} onValueChange={setUploadCat}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {FOOD_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <input
              id="food-upload-input"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleBulkUpload(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              disabled={uploading}
              onClick={() => document.getElementById('food-upload-input')?.click()}
              className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
              {uploadProgress || 'Upload dish photo(s)'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Search food assets..."
            className="pl-9 bg-white"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {FOOD_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-zinc-200 animate-pulse" />
          ))}
        </div>
      ) : images.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-zinc-500">
            No food photos yet. Upload dish images above to reuse them across posters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {images.map((img) => (
            <Card key={img.id} className="overflow-hidden">
              <div className="aspect-square bg-zinc-900 relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                <Badge className="absolute top-2 left-2 bg-zinc-950/85 text-yellow-400 border-0 text-[11px]">
                  {img.category}
                </Badge>
                <Badge className="absolute bottom-2 left-2 bg-white/90 text-zinc-900 border-0 text-[11px]">
                  Used in {img.usage_count ?? 0} poster(s)
                </Badge>
              </div>
              <CardContent className="p-3 space-y-2">
                <p className="font-semibold text-sm text-zinc-900 truncate">{img.name}</p>
                <div className="flex gap-1.5">
                  <input
                    id={`replace-${img.id}`}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void replaceAssetFile(img, f);
                      e.target.value = '';
                    }}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-xs"
                    onClick={() => document.getElementById(`replace-${img.id}`)?.click()}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" /> Replace
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600"
                    onClick={() => void tryDelete(img)}
                    title="Delete asset"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
        </TabsContent>

        <TabsContent value="menu" className="space-y-5 mt-0">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white border border-zinc-200 rounded-xl p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <Input
                placeholder="Search 189 dishes (e.g. Chicken 65, Shawarma, Prawn Biriyani, Naan)..."
                className="pl-9 bg-zinc-50"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={menuCategory} onValueChange={setMenuCategory}>
                <SelectTrigger className="w-52 bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories ({MENU_CATEGORIES.length})</SelectItem>
                  {MENU_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1 bg-zinc-100 rounded-lg p-1">
                {(['all', 'veg', 'nonveg'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMenuVeg(v)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      menuVeg === v ? 'bg-zinc-950 text-yellow-400' : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {v === 'all' ? 'All' : v === 'veg' ? 'Veg' : 'Non-Veg'}
                  </button>
                ))}
              </div>
              <Badge variant="secondary" className="text-xs">
                Showing {filteredMenu.length} / {MENU_CATALOG.length}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredMenu.map((dish) => (
              <Card key={dish.id} className="overflow-hidden flex flex-col justify-between">
                <div className="flex items-center gap-3 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={dish.imageUrl}
                    alt={dish.name}
                    loading="lazy"
                    className="h-16 w-16 rounded-lg object-cover bg-zinc-900 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-sm border shrink-0 ${
                          dish.veg ? 'bg-emerald-500 border-emerald-700' : 'bg-red-500 border-red-700'
                        }`}
                        title={dish.veg ? 'Veg' : 'Non-Veg'}
                      />
                      <span className="text-[11px] font-medium text-zinc-500 truncate">{dish.category}</span>
                    </div>
                    <p className="font-semibold text-sm text-zinc-900 leading-snug line-clamp-2">{dish.name}</p>
                    <p className="text-base font-black text-amber-600 mt-1">{dish.price}</p>
                  </div>
                </div>
                <CardContent className="px-3 pb-3 pt-0">
                  <Button
                    size="sm"
                    disabled={creatingDishId === dish.id}
                    onClick={() => void createPosterFromDish(dish)}
                    className="w-full bg-zinc-950 hover:bg-zinc-800 text-yellow-400 text-xs font-semibold"
                  >
                    {creatingDishId === dish.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Create Promo Poster
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Active usage protection modal */}
      <Dialog open={Boolean(conflictImg)} onOpenChange={(v) => !v && setConflictImg(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" /> Asset actively in use
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">
              <strong>{conflictImg?.name}</strong> is used in {conflictRefs.length} active poster(s):
            </p>
            <ul className="list-disc pl-5 text-xs text-zinc-700 space-y-0.5">
              {conflictRefs.map((r) => (
                <li key={r.id}>{r.title}</li>
              ))}
            </ul>
            <div className="space-y-1.5 pt-2">
              <Label className="text-xs">Replace across posters with another food image:</Label>
              <Select value={replacementId} onValueChange={setReplacementId}>
                <SelectTrigger><SelectValue placeholder="Choose replacement..." /></SelectTrigger>
                <SelectContent>
                  {images
                    .filter((i) => i.id !== conflictImg?.id)
                    .map((i) => (
                      <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                disabled={!replacementId}
                onClick={() => void resolveConflict(false)}
                className="flex-1 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                Replace & move to Trash
              </Button>
              <Button variant="destructive" onClick={() => void resolveConflict(true)}>
                Delete anyway
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
