import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { sanitizeSegment, signMediaPath } from './security';

const LOCAL_STORAGE_ROOT = process.env.VERCEL
  ? path.join('/tmp', 'midnight-cravings-uploads')
  : path.resolve(process.cwd(), 'storage', 'uploads');

export interface StoredObject {
  storageKey: string;
  url: string;
  provider: 'local' | 's3';
}

function isS3Configured(): boolean {
  return Boolean(
    process.env.STORAGE_PROVIDER === 's3' &&
      process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY &&
      process.env.S3_ENDPOINT
  );
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

async function s3Request(
  method: 'PUT' | 'GET' | 'DELETE',
  storageKey: string,
  body?: Buffer,
  contentType?: string
): Promise<Response> {
  const endpoint = process.env.S3_ENDPOINT!.replace(/\/$/, '');
  const bucket = process.env.S3_BUCKET!;
  const region = process.env.S3_REGION || 'us-east-1';
  const accessKey = process.env.S3_ACCESS_KEY_ID!;
  const secretKey = process.env.S3_SECRET_ACCESS_KEY!;

  const targetUrl = new URL(`${endpoint}/${bucket}/${storageKey}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? Buffer.alloc(0));

  const headers: Record<string, string> = {
    host: targetUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headers['content-type'] = contentType;

  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = signedHeaderNames.join(';');

  const canonicalRequest = [
    method,
    targetUrl.pathname,
    targetUrl.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  headers.Authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return fetch(targetUrl.toString(), {
    method,
    headers,
    body: body ? new Uint8Array(body) : undefined,
  });
}

export function buildSignedMediaUrl(storageKey: string, ttlSeconds = 86400): string {
  const cleanKey = storageKey.replace(/^\/+/, '');
  const { exp, sig } = signMediaPath(cleanKey, ttlSeconds);
  return `/api/media/${cleanKey}?exp=${exp}&sig=${sig}`;
}

export async function saveUploadedObject(
  folder: 'posters' | 'originals' | 'food' | 'branding' | 'templates' | 'exports',
  buffer: Buffer,
  ext: string,
  mimeType: string
): Promise<StoredObject> {
  const fileName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${sanitizeSegment(ext)}`;
  const storageKey = `${sanitizeSegment(folder)}/${fileName}`;

  if (isS3Configured()) {
    const res = await s3Request('PUT', storageKey, buffer, mimeType);
    if (!res.ok) {
      throw new Error(`S3 upload failed with HTTP ${res.status}`);
    }
    return {
      storageKey,
      url: buildSignedMediaUrl(storageKey),
      provider: 's3',
    };
  }

  const absPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
  if (!absPath.startsWith(LOCAL_STORAGE_ROOT)) {
    throw new Error('Invalid storage path');
  }
  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, buffer);

  return {
    storageKey,
    url: buildSignedMediaUrl(storageKey),
    provider: 'local',
  };
}

export async function readStoredObject(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const cleanKey = storageKey.replace(/^\/+/, '').replace(/\.\./g, '');
  const ext = path.extname(cleanKey).toLowerCase();
  const mimeType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : ext === '.zip'
      ? 'application/zip'
      : 'image/jpeg';

  if (isS3Configured()) {
    const res = await s3Request('GET', cleanKey);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return { buffer: Buffer.from(arr), mimeType: res.headers.get('content-type') || mimeType };
  }

  const absPath = path.resolve(LOCAL_STORAGE_ROOT, cleanKey);
  if (!absPath.startsWith(LOCAL_STORAGE_ROOT)) return null;
  try {
    const buffer = await fs.readFile(absPath);
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

export async function deleteStoredObject(storageKey: string): Promise<void> {
  if (!storageKey) return;
  const cleanKey = storageKey.replace(/^\/+/, '').replace(/\.\./g, '');
  if (isS3Configured()) {
    await s3Request('DELETE', cleanKey).catch(() => {});
    return;
  }
  const absPath = path.resolve(LOCAL_STORAGE_ROOT, cleanKey);
  if (absPath.startsWith(LOCAL_STORAGE_ROOT)) {
    await fs.unlink(absPath).catch(() => {});
  }
}
