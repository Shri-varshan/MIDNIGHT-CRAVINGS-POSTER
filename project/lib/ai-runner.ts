import { AiAnalysisJob } from './models';
import { getDevStore, isLocalDevNoDb } from './dev-store';
import { readStoredObject, saveUploadedObject } from './storage';

export function aiServiceUrl(): string {
  return (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');
}

export function aiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.AI_SERVICE_API_KEY) {
    headers['x-api-key'] = process.env.AI_SERVICE_API_KEY;
  }
  return headers;
}

async function updateJobState(jobId: string, patch: Record<string, any>) {
  if (isLocalDevNoDb()) {
    const job = getDevStore().aiJobs.find((j) => j.id === jobId);
    if (job) {
      Object.assign(job, patch);
      if (patch.currentStep) job.current_step = patch.currentStep;
      if (patch.workingUrl) job.working_url = patch.workingUrl;
      if (patch.inpaintedUrl) job.inpainted_url = patch.inpaintedUrl;
      if (patch.ocrResults) job.ocr_results = patch.ocrResults;
      if (patch.providerInfo) job.provider_info = patch.providerInfo;
      job.updated_at = new Date().toISOString();
    }
    return;
  }
  await AiAnalysisJob.updateOne({ _id: jobId }, patch);
}

export async function runAnalysisJobInBackground(jobId: string, storageKey: string) {
  const baseUrl = aiServiceUrl();
  try {
    await updateJobState(jobId, {
      status: 'preprocessing',
      progress: 18,
      currentStep: 'Preprocessing image & palette extraction',
    });

    const stored = await readStoredObject(storageKey);
    if (!stored) {
      throw new Error('Immutable original poster file could not be read from storage.');
    }

    await updateJobState(jobId, {
      status: 'detecting_text',
      progress: 38,
      currentStep: 'Detecting text & layout regions',
    });

    const base64 = `data:${stored.mimeType};base64,${stored.buffer.toString('base64')}`;
    let data: any = null;
    try {
      const res = await fetch(`${baseUrl}/v1/analyze`, {
        method: 'POST',
        headers: aiHeaders(),
        body: JSON.stringify({ image_base64: base64 }),
        signal: AbortSignal.timeout(45_000),
      });
      if (res.ok) {
        data = await res.json();
      }
    } catch {
      // Python CV service optional (e.g. serverless Vercel) — fall back cleanly to built-in Studio mode
      data = null;
    }

    if (!data) {
      await updateJobState(jobId, {
        status: 'ready_for_review',
        progress: 100,
        currentStep: 'Ready for Midnight Cravings replacement',
        workingUrl: null,
        inpaintedUrl: null,
        ocrResults: [],
        regions: [],
        warnings: [
          'Opened in Free Browser Poster Reuse mode — use "Erase Old Text / Logo" and "Stamp Midnight Cravings" directly in Studio.',
        ],
        providerInfo: { ocr_engine: 'built_in_browser_studio' },
        error: null,
      });
      return;
    }

    await updateJobState(jobId, {
      status: 'reconstructing_background',
      progress: 72,
      currentStep: 'Reconstructing background & masks',
    });

    let workingUrl: string | null = null;
    let inpaintedUrl: string | null = null;

    if (typeof data.working_image_data_url === 'string' && data.working_image_data_url.includes(',')) {
      const wBuf = Buffer.from(data.working_image_data_url.split(',')[1], 'base64');
      const savedW = await saveUploadedObject('posters', wBuf, 'png', 'image/png');
      workingUrl = savedW.url;
    }
    if (typeof data.inpainted_image_data_url === 'string' && data.inpainted_image_data_url.includes(',')) {
      const iBuf = Buffer.from(data.inpainted_image_data_url.split(',')[1], 'base64');
      const savedI = await saveUploadedObject('posters', iBuf, 'png', 'image/png');
      inpaintedUrl = savedI.url;
    }

    await updateJobState(jobId, {
      status: 'creating_layers',
      progress: 90,
      currentStep: 'Creating editable design layers',
    });

    await updateJobState(jobId, {
      status: 'ready_for_review',
      progress: 100,
      currentStep: 'Ready for review',
      width: data.width || 1080,
      height: data.height || 1350,
      palette: data.palette || [],
      workingUrl,
      inpaintedUrl,
      ocrResults: data.ocr_results || [],
      regions: (data.regions || []).map((r: any) => ({
        id: r.id,
        kind: r.kind,
        bbox: r.bbox,
        confidence: r.confidence,
        mask_polygon: r.mask_polygon || [],
        crop_url: r.crop_data_url || null,
        dominant_color: r.dominant_color || '#18181B',
      })),
      warnings: data.warnings || [],
      providerInfo: data.provider_info || {},
      error: null,
    });
  } catch (err) {
    await updateJobState(jobId, {
      status: 'failed',
      progress: 0,
      currentStep: 'Analysis failed',
      error: err instanceof Error ? err.message : 'AI analysis failed.',
    });
  }
}
