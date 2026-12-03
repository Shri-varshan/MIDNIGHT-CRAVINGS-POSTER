'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { uploadToMedia } from '@/lib/activity';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Sparkles,
  Upload,
  Loader2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';

interface JobSummary {
  id: string;
  status: string;
  progress: number;
  current_step: string;
  original_url: string;
  width: number;
  height: number;
  error: string | null;
  poster_id: string | null;
  created_at: string;
}

export default function AiImportPage() {
  const router = useRouter();
  const [aiStatus, setAiStatus] = useState<{ connected: boolean; providers?: any; error?: string } | null>(null);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [uploading, setUploading] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<JobSummary | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    const res = await fetch('/api/ai/analyze?jobs=1', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setJobs(data.jobs ?? []);
    }
  }, []);

  useEffect(() => {
    fetch('/api/ai/analyze', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() => setAiStatus({ connected: false, error: 'Unable to check AI service status.' }));
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!activeJobId) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/ai/jobs/${activeJobId}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setActiveJob(data.job);
      if (data.job.status === 'ready_for_review' || data.job.status === 'failed') {
        clearInterval(timer);
        void loadJobs();
        if (data.job.status === 'ready_for_review') {
          router.push(`/import/${data.job.id}`);
        }
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [activeJobId, loadJobs, router]);

  async function handleFile(file: File) {
    setUploadError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/ai/analyze', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Could not upload poster.');
      } else {
        setActiveJobId(data.job.id);
        setActiveJob(data.job);
        void loadJobs();
      }
    } catch {
      setUploadError('Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function retryJob(id: string) {
    await fetch(`/api/ai/jobs/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'retry' }),
    });
    setActiveJobId(id);
    void loadJobs();
  }

  async function handleDirectStudio(file: File) {
    setUploadError(null);
    setUploading(true);
    try {
      const up = await uploadToMedia(file, 'originals', file.name);
      if (up.error || !up.url) {
        setUploadError(up.error || 'Could not upload poster.');
        return;
      }
      const w = up.width && up.width >= 100 ? up.width : 1080;
      const h = up.height && up.height >= 100 ? up.height : 1350;
      const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: baseTitle ? `Midnight Cravings — ${baseTitle}` : 'Midnight Cravings Reused Poster',
          width: w,
          height: h,
          backgroundColor: '#09090B',
          originalPosterUrl: up.url,
          layout: {
            backgroundColor: '#09090B',
            elements: [
              {
                id: 'reused-poster-bg',
                name: 'Other Restaurant Poster',
                roleTag: 'background',
                type: 'image',
                x: 0,
                y: 0,
                width: w,
                height: h,
                src: up.url,
                fit: 'cover',
                rotation: 0,
                opacity: 1,
                locked: true,
                visible: true,
              },
            ],
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Could not open poster in studio.');
        return;
      }
      router.push(`/posters/${data.poster.id}/edit`);
    } catch {
      setUploadError('Failed to open poster.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Reuse Other Restaurant Poster"
        description="100% free & zero monthly AI subscription: upload any restaurant poster, erase their name/logo cleanly, stamp Midnight Cravings & your dishes, and download HD."
      />

      <div className="mb-6 rounded-xl border border-zinc-200 bg-white p-4 flex items-start gap-3 text-sm text-zinc-700">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-zinc-900">
            {aiStatus?.connected
              ? 'Free Offline Region Detector + Studio Erase Tools Active'
              : 'Free Browser Studio Reuse Mode Active (No Paid API Keys Needed)'}
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">
            Upload any restaurant design cleanly. Erase old logos/words seamlessly in one drag and drop your Midnight Cravings dishes & contact bar on top.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardContent className="p-6 space-y-5">
            <div className="border-2 border-dashed border-zinc-300 rounded-2xl p-10 text-center bg-zinc-50 hover:border-yellow-400 transition-colors">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-950 text-yellow-400 mb-4">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold text-zinc-900">Upload any restaurant poster (JPG, PNG, WebP)</h2>
              <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                Open straight in the Studio to erase old text/logos & stamp Midnight Cravings, or run free box detection first.
              </p>
              <input
                id="ai-poster-direct"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleDirectStudio(f);
                  e.target.value = '';
                }}
              />
              <input
                id="ai-poster-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = '';
                }}
              />
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Button
                  disabled={uploading}
                  onClick={() => document.getElementById('ai-poster-direct')?.click()}
                  className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                  Open Straight in Studio (Instant)
                </Button>
                <Button
                  variant="outline"
                  disabled={uploading}
                  onClick={() => document.getElementById('ai-poster-upload')?.click()}
                  className="bg-white"
                >
                  Auto-Detect & Erase First
                </Button>
              </div>
              {uploadError && <p role="alert" className="text-sm text-red-600 mt-3">{uploadError}</p>}
            </div>

            {activeJob && (
              <div className="rounded-xl border border-zinc-200 p-4 space-y-2 bg-white">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-zinc-900">{activeJob.current_step}</span>
                  <Badge variant={activeJob.status === 'failed' ? 'destructive' : 'secondary'}>
                    {activeJob.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <Progress value={activeJob.progress} className="h-2" />
                {activeJob.error && <p className="text-xs text-red-600">{activeJob.error}</p>}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <h3 className="font-semibold text-zinc-900">Active AI Engines</h3>
            {aiStatus?.connected && aiStatus.providers ? (
              <div className="space-y-2 text-xs text-zinc-600">
                <div className="flex justify-between"><span>OCR</span><strong className="text-zinc-900">{aiStatus.providers.ocr_engine}</strong></div>
                <div className="flex justify-between"><span>Segmentation</span><strong className="text-zinc-900">{aiStatus.providers.segmentation_engine}</strong></div>
                <div className="flex justify-between"><span>Inpainting</span><strong className="text-zinc-900">{aiStatus.providers.inpainting_engine}</strong></div>
                <div className="flex justify-between"><span>Copywriter LLM</span><strong className="text-zinc-900">{aiStatus.providers.llm_provider}</strong></div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Connect the Python FastAPI service to view active models.</p>
            )}

            <div className="pt-4 border-t border-zinc-200 space-y-2">
              <h3 className="font-semibold text-zinc-900 text-sm">Recent Analysis Jobs</h3>
              {jobs.length === 0 ? (
                <p className="text-xs text-zinc-400">No analyzed posters yet.</p>
              ) : (
                jobs.map((j) => (
                  <div key={j.id} className="rounded-lg border border-zinc-200 p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 truncate">
                        {j.status === 'ready_for_review' || j.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> {j.status.replace(/_/g, ' ')}
                          </span>
                        ) : (
                          j.status.replace(/_/g, ' ')
                        )}
                      </p>
                      <p className="text-[11px] text-zinc-400">{new Date(j.created_at).toLocaleString()}</p>
                    </div>
                    {j.status === 'failed' ? (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void retryJob(j.id)}>
                        <RotateCcw className="h-3 w-3 mr-1" /> Retry
                      </Button>
                    ) : (
                      <Link href={`/import/${j.id}`}>
                        <Button size="sm" variant="outline" className="h-7 text-xs">
                          Review <ArrowRight className="h-3 w-3 ml-1" />
                        </Button>
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
