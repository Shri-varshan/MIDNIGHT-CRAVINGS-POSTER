'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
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

  return (
    <AppShell>
      <PageHeader
        title="AI External Poster Import"
        description="Upload a reference JPG or PNG poster. Our Python CV pipeline detects text, segments food regions, reconstructs background, and swaps Midnight Cravings branding."
      />

      {aiStatus && !aiStatus.connected && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Python FastAPI AI Service Offline</p>
            <p className="text-xs text-amber-800 mt-1">{aiStatus.error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardContent className="p-6 space-y-5">
            <div className="border-2 border-dashed border-zinc-300 rounded-2xl p-10 text-center bg-zinc-50 hover:border-yellow-400 transition-colors">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-950 text-yellow-400 mb-4">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold text-zinc-900">Upload reference poster (JPG or PNG)</h2>
              <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                An immutable original source copy is saved automatically. Long-running analysis runs asynchronously with real step progress.
              </p>
              <input
                id="ai-poster-upload"
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = '';
                }}
              />
              <Button
                disabled={uploading}
                onClick={() => document.getElementById('ai-poster-upload')?.click()}
                className="mt-5 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                Select reference poster
              </Button>
              {uploadError && <p className="text-sm text-red-600 mt-3">{uploadError}</p>}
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
