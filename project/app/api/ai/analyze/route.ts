import { NextResponse } from 'next/server';
import { AiAnalysisJob } from '@/lib/models';
import { aiServiceUrl, runAnalysisJobInBackground } from '@/lib/ai-runner';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  getClientIp,
  sniffImageBuffer,
} from '@/lib/security';
import { saveUploadedObject } from '@/lib/storage';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  if (searchParams.get('jobs') === '1') {
    if (isLocalDevNoDb()) {
      const jobs = getDevStore().aiJobs.slice(0, 15);
      return NextResponse.json({ jobs });
    }
    const jobs = await AiAnalysisJob.find().sort({ createdAt: -1 }).limit(15).lean();
    return NextResponse.json({
      jobs: jobs.map((j: any) => ({
        id: String(j._id),
        status: j.status,
        progress: j.progress,
        current_step: j.currentStep,
        original_url: j.originalUrl,
        width: j.width,
        height: j.height,
        error: j.error || null,
        poster_id: j.posterId ? String(j.posterId) : null,
        created_at: j.createdAt,
      })),
    });
  }

  try {
    const res = await fetch(`${aiServiceUrl()}/health`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      return NextResponse.json({ connected: false, error: `AI service HTTP ${res.status}` });
    }
    const data = await res.json();
    return NextResponse.json({ connected: true, providers: data.providers });
  } catch {
    return NextResponse.json({
      connected: false,
      error: `Python AI service unreachable at ${aiServiceUrl()}. Start uvicorn in ai-service/.`,
    });
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai_analyze:${auth.ctx.profile.id}:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'Please upload a JPG or PNG poster image.' }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Poster image must be under 12 MB.' }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffImageBuffer(buf);
    if (!sniffed.valid || (sniffed.mimeType !== 'image/png' && sniffed.mimeType !== 'image/jpeg')) {
      return NextResponse.json(
        { error: 'Only valid JPG and PNG reference posters are supported.' },
        { status: 400 }
      );
    }

    // Create immutable original source copy
    const stored = await saveUploadedObject('originals', buf, sniffed.ext!, sniffed.mimeType);

    if (isLocalDevNoDb()) {
      const id = newDevId();
      const job = {
        id,
        status: 'uploading',
        progress: 8,
        current_step: 'Saved immutable original copy',
        original_url: stored.url,
        storageKey: stored.storageKey,
        width: sniffed.width,
        height: sniffed.height,
        mimeType: sniffed.mimeType,
        created_at: new Date().toISOString(),
      };
      getDevStore().aiJobs.unshift(job);
      void runAnalysisJobInBackground(id, stored.storageKey);
      return NextResponse.json({ job }, { status: 202 });
    }

    const job = await AiAnalysisJob.create({
      userId: auth.ctx.profile.id,
      status: 'uploading',
      progress: 8,
      currentStep: 'Saved immutable original copy',
      originalUrl: stored.url,
      storageKey: stored.storageKey,
      width: sniffed.width,
      height: sniffed.height,
      mimeType: sniffed.mimeType,
    });

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'started AI poster analysis',
      entityType: 'ai_job',
      entityId: String(job._id),
      entityName: 'Reference poster',
    });

    // Trigger non-blocking background analysis so ordinary requests never block
    void runAnalysisJobInBackground(String(job._id), stored.storageKey);

    return NextResponse.json(
      {
        job: {
          id: String(job._id),
          status: job.status,
          progress: job.progress,
          current_step: job.currentStep,
          original_url: job.originalUrl,
        },
      },
      { status: 202 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to start AI analysis.' },
      { status: 500 }
    );
  }
}
