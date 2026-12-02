'use client';

import { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/app-shell';
import { useAuth } from '@/lib/auth-mongo';
import { uploadToMedia } from '@/lib/activity';
import type { Branding } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, Save, Upload, ShieldAlert } from 'lucide-react';

export default function BrandingPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState<Branding>({
    id: '',
    restaurant_name: 'Midnight Cravings',
    tagline: '',
    logo_url: null,
    phone: '',
    email: '',
    address: '',
    website: '',
    instagram: '',
    facebook: '',
    footer: '',
    primary_color: '#FACC15',
    secondary_color: '#09090B',
    updated_at: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/branding', { cache: 'no-store' });
        const data = await res.json();
        if (data.branding) setForm(data.branding);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setMessage(null);
    const res = await fetch('/api/branding', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage(data.error || 'Could not save branding.');
    } else {
      setForm(data.branding);
      setMessage('Midnight Cravings branding saved.');
    }
  }

  async function handleLogoUpload(file: File) {
    if (!isAdmin) return;
    setUploadingLogo(true);
    const res = await uploadToMedia(file, 'branding', file.name);
    setUploadingLogo(false);
    if (res.error || !res.url) {
      setMessage(res.error || 'Logo upload failed');
      return;
    }
    setForm((prev) => ({ ...prev, logo_url: res.url }));
  }

  return (
    <AppShell>
      <PageHeader
        title="Midnight Cravings Branding"
        description="Automatically applied when replacing external restaurant branding in AI-analyzed posters."
        action={
          <Badge variant="secondary" className="bg-zinc-900 text-yellow-400">
            {isAdmin ? 'Admin Editable' : 'Read-only Preview'}
          </Badge>
        }
      />

      {!isAdmin && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Only Admin accounts can modify official Midnight Cravings branding. Client Managers can preview and apply it automatically.
        </div>
      )}

      {loading ? (
        <div className="py-24 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-zinc-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardContent className="p-6">
              <form onSubmit={save} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Restaurant name</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.restaurant_name}
                      onChange={(e) => setForm({ ...form, restaurant_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tagline</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.tagline}
                      onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Order phone</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Email</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Restaurant address</Label>
                  <Input
                    disabled={!isAdmin}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label>Instagram</Label>
                    <Input
                      disabled={!isAdmin}
                      placeholder="@midnightcravings"
                      value={form.instagram}
                      onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Facebook</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.facebook}
                      onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Website</Label>
                    <Input
                      disabled={!isAdmin}
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Promotional footer</Label>
                  <Input
                    disabled={!isAdmin}
                    value={form.footer}
                    onChange={(e) => setForm({ ...form, footer: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div className="space-y-1.5">
                    <Label>Primary accent color</Label>
                    <input
                      type="color"
                      disabled={!isAdmin}
                      value={form.primary_color}
                      onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                      className="h-10 w-full rounded border border-zinc-300 cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Secondary dark color</Label>
                    <input
                      type="color"
                      disabled={!isAdmin}
                      value={form.secondary_color}
                      onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                      className="h-10 w-full rounded border border-zinc-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <input
                      id="logo-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleLogoUpload(f);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!isAdmin || uploadingLogo}
                      onClick={() => document.getElementById('logo-upload')?.click()}
                      className="w-full"
                    >
                      {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                      Upload logo
                    </Button>
                  </div>
                </div>

                {message && <p className="text-sm text-zinc-700 bg-zinc-100 rounded-md px-3 py-2">{message}</p>}

                {isAdmin && (
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                    Save branding
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>

          <Card className="bg-zinc-950 text-white border-zinc-800">
            <CardContent className="p-6 space-y-4">
              <p className="text-xs uppercase tracking-wider text-yellow-400 font-semibold">Live Brand Card Preview</p>
              <div
                className="rounded-xl p-5 border border-zinc-800 space-y-3"
                style={{ backgroundColor: form.secondary_color }}
              >
                {form.logo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.logo_url} alt="Logo" className="h-14 w-auto object-contain" />
                )}
                <h3 className="text-xl font-extrabold" style={{ color: form.primary_color }}>
                  {form.restaurant_name}
                </h3>
                {form.tagline && <p className="text-sm text-zinc-300">{form.tagline}</p>}
                <div className="pt-2 border-t border-zinc-800 text-xs text-zinc-400 space-y-1">
                  {form.phone && <p>Order: {form.phone}</p>}
                  {form.address && <p>{form.address}</p>}
                  {form.instagram && <p>IG: {form.instagram}</p>}
                  {form.footer && <p className="pt-1 font-medium text-zinc-200">{form.footer}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
