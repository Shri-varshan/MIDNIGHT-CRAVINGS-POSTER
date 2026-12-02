import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  getClientIp,
  sniffImageBuffer,
} from '@/lib/security';
import { saveUploadedObject } from '@/lib/storage';

const VALID_FOLDERS = new Set(['posters', 'originals', 'food', 'branding', 'templates']);

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rl = checkRateLimit(`upload:${auth.ctx.profile.id}:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Upload rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get('file');
    const folderRaw = String(form.get('folder') || 'posters');
    const folder = (VALID_FOLDERS.has(folderRaw) ? folderRaw : 'posters') as
      | 'posters'
      | 'originals'
      | 'food'
      | 'branding'
      | 'templates';

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `File exceeds the ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB upload limit.` },
        { status: 413 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffImageBuffer(buf);
    if (!sniffed.valid || !sniffed.mimeType || !sniffed.ext || !ALLOWED_IMAGE_MIME_TYPES.has(sniffed.mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported or corrupted image file. Upload a valid PNG, JPG, or WebP image.' },
        { status: 400 }
      );
    }

    const stored = await saveUploadedObject(folder, buf, sniffed.ext, sniffed.mimeType);
    return NextResponse.json({
      url: stored.url,
      storageKey: stored.storageKey,
      provider: stored.provider,
      mimeType: sniffed.mimeType,
      sizeBytes: buf.length,
      width: sniffed.width,
      height: sniffed.height,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed.' },
      { status: 500 }
    );
  }
}
