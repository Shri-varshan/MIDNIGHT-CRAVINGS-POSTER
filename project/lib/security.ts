import crypto from 'crypto';
import { z } from 'zod';

export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB
export const TRASH_RETENTION_DAYS = 30;

export function normalizePhone(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function computeScheduledPurgeAt(from = new Date()): Date {
  return new Date(from.getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export function isNotDeletedFilter() {
  return { $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }] };
}

/**
 * Verify magic bytes so spoofed MIME types or dangerous payloads cannot be uploaded as images.
 */
export function sniffImageBuffer(buf: Buffer): {
  valid: boolean;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | null;
  ext: 'png' | 'jpg' | 'webp' | null;
  width: number;
  height: number;
} {
  if (buf.length < 16) {
    return { valid: false, mimeType: null, ext: null, width: 0, height: 0 };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height at bytes 16..24
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a &&
    buf.length >= 24
  ) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { valid: width > 0 && height > 0, mimeType: 'image/png', ext: 'png', width, height };
  }

  // JPEG: FF D8 FF ... parse SOF0/SOF2 for dimensions
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let offset = 2;
    let width = 0;
    let height = 0;
    while (offset + 4 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0xd9) continue;
      if (offset + 2 > buf.length) break;
      const len = buf.readUInt16BE(offset);
      if (len < 2 || offset + len > buf.length) break;
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 7 <= buf.length) {
          height = buf.readUInt16BE(offset + 3);
          width = buf.readUInt16BE(offset + 5);
          break;
        }
      }
      offset += len;
    }
    return { valid: true, mimeType: 'image/jpeg', ext: 'jpg', width, height };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { valid: true, mimeType: 'image/webp', ext: 'webp', width: 0, height: 0 };
  }

  return { valid: false, mimeType: null, ext: null, width: 0, height: 0 };
}

export function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, '_');
}

// Sliding-window in-memory rate limiter (per key).
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const hits = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= limit) {
    const oldest = hits[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(key, hits);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  return { allowed: true, remaining: Math.max(0, limit - hits.length), retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

function signingSecret(): string {
  return process.env.SESSION_SECRET || process.env.MEDIA_SIGNING_SECRET || 'dev-insecure-signing-secret';
}

export function signMediaPath(storageKey: string, ttlSeconds = 3600): { exp: number; sig: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac('sha256', signingSecret())
    .update(`${storageKey}:${exp}`)
    .digest('hex');
  return { exp, sig };
}

export function verifyMediaSignature(storageKey: string, expStr: string | null, sig: string | null): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto
    .createHmac('sha256', signingSecret())
    .update(`${storageKey}:${exp}`)
    .digest('hex');
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export const registerSchema = z.object({
  phone: z.string().trim().min(7, 'Phone number must be at least 7 characters').max(30),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  phone: z.string().trim().min(3),
  password: z.string().min(1),
});

export const createPosterSchema = z.object({
  title: z.string().trim().min(1).max(160).default('Untitled poster'),
  width: z.number().int().min(100).max(6000).default(1080),
  height: z.number().int().min(100).max(6000).default(1350),
  backgroundColor: z.string().trim().max(32).optional(),
  layout: z.any().optional(),
  templateId: z.string().nullable().optional(),
  aiJobId: z.string().nullable().optional(),
  originalPosterUrl: z.string().nullable().optional(),
});

export const updatePosterSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  status: z.enum(['draft', 'final']).optional(),
  width: z.number().int().min(100).max(6000).optional(),
  height: z.number().int().min(100).max(6000).optional(),
  backgroundColor: z.string().trim().max(32).optional(),
  layout: z.any().optional(),
  previewUrl: z.string().nullable().optional(),
  versionNote: z.string().max(200).optional(),
});

export const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  width: z.number().int().min(100).max(6000).default(1080),
  height: z.number().int().min(100).max(6000).default(1080),
  layout: z.any().optional(),
  previewUrl: z.string().nullable().optional(),
  isFlatTemplate: z.boolean().optional(),
  sourceImageUrl: z.string().nullable().optional(),
});
