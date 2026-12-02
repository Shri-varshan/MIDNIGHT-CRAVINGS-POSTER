import type { CanvasDoc, CanvasElement } from './types';
import { normalizeHex } from './canvas';

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const out: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

function drawTextElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  showSelection: boolean
) {
  const size = el.fontSize ?? 40;
  const weight = el.fontWeight ?? 700;
  ctx.font = `${weight} ${size}px ${el.fontFamily ?? 'sans-serif'}`;
  ctx.textBaseline = 'top';
  const raw = el.uppercase ? (el.text ?? '').toUpperCase() : el.text ?? '';
  const lines = wrapLines(ctx, raw, Math.max(20, el.width));
  const lineHeight = size * (el.lineHeight ?? 1.2);
  const blockHeight = Math.max(el.height, lines.length * lineHeight);

  if (el.textBackground) {
    ctx.fillStyle = el.textBackground;
    ctx.fillRect(el.x, el.y, el.width, blockHeight);
  }

  ctx.fillStyle = normalizeHex(el.color ?? '#FFFFFF', '#FFFFFF');
  let y = el.y;

  let startX = el.x;
  if (el.align === 'center') {
    ctx.textAlign = 'center';
    startX = el.x + el.width / 2;
  } else if (el.align === 'right') {
    ctx.textAlign = 'right';
    startX = el.x + el.width;
  } else {
    ctx.textAlign = 'left';
  }

  for (const line of lines) {
    ctx.fillText(line, startX, y);
    y += lineHeight;
  }

  if (showSelection) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(el.x - 4, el.y - 4, el.width + 8, y - el.y + 4);
    ctx.setLineDash([]);
  }
}

function drawShapeElement(ctx: CanvasRenderingContext2D, el: CanvasElement, showSelection: boolean) {
  ctx.save();
  if (el.shadowColor && el.shadowBlur) {
    ctx.shadowColor = el.shadowColor;
    ctx.shadowBlur = el.shadowBlur;
    ctx.shadowOffsetX = el.shadowOffsetX ?? 0;
    ctx.shadowOffsetY = el.shadowOffsetY ?? 4;
  }
  ctx.fillStyle = normalizeHex(el.fill ?? '#FACC15');
  if (el.shape === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (el.stroke && el.strokeWidth) {
      ctx.strokeStyle = el.stroke;
      ctx.lineWidth = el.strokeWidth;
      ctx.stroke();
    }
  } else {
    roundRectPath(ctx, el.x, el.y, el.width, el.height, el.radius ?? 0);
    ctx.fill();
    if (el.stroke && el.strokeWidth) {
      ctx.strokeStyle = el.stroke;
      ctx.lineWidth = el.strokeWidth;
      ctx.stroke();
    }
  }
  ctx.restore();

  if (showSelection) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(el.x, el.y, el.width, el.height);
    ctx.setLineDash([]);
  }
}

function drawImageElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  img: HTMLImageElement | HTMLCanvasElement,
  showSelection: boolean
) {
  ctx.save();
  if (el.maskShape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  } else if (el.maskShape === 'rounded' || (el.radius ?? 0) > 0) {
    roundRectPath(ctx, el.x, el.y, el.width, el.height, el.maskShape === 'rounded' ? 28 : el.radius ?? 0);
    ctx.clip();
  }

  if (el.fit === 'contain') {
    const scale = Math.min(el.width / img.width, el.height / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, el.x + (el.width - w) / 2, el.y + (el.height - h) / 2, w, h);
  } else {
    const scale = Math.max(el.width / img.width, el.height / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    roundRectPath(ctx, el.x, el.y, el.width, el.height, el.radius ?? 0);
    ctx.clip();
    ctx.drawImage(img, el.x + (el.width - w) / 2, el.y + (el.height - h) / 2, w, h);
  }
  ctx.restore();

  if (showSelection) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(el.x, el.y, el.width, el.height);
    ctx.setLineDash([]);
  }
}

const globalImagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const thumbDataUrlCache = new Map<string, string>();
const MAX_THUMB_CACHE = 120;

export async function loadImageEl(src: string): Promise<HTMLImageElement> {
  const existing = globalImagePromiseCache.get(src);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      globalImagePromiseCache.delete(src);
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });

  if (globalImagePromiseCache.size > 200) {
    const firstKey = globalImagePromiseCache.keys().next().value;
    if (firstKey) globalImagePromiseCache.delete(firstKey);
  }
  globalImagePromiseCache.set(src, p);
  return p;
}

async function waitForFontsFast(timeoutMs = 500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // ignore font timeout
  }
}

export async function renderDocToCanvas(
  doc: CanvasDoc,
  width: number,
  height: number,
  background: string,
  imageCache: Map<string, HTMLImageElement | HTMLCanvasElement>,
  selectedId: string | null = null
): Promise<HTMLCanvasElement> {
  await waitForFontsFast(500);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = doc.backgroundColor || background || '#09090B';
  ctx.fillRect(0, 0, width, height);

  for (const el of doc.elements) {
    if (!el.visible) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    if (el.rotation) {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    if (el.type === 'text') {
      drawTextElement(ctx, el, el.id === selectedId);
    } else if (el.type === 'shape') {
      drawShapeElement(ctx, el, el.id === selectedId);
    } else if (el.type === 'image' && el.src) {
      const cached = imageCache.get(el.src);
      if (cached) {
        drawImageElement(ctx, el, cached, el.id === selectedId);
      }
    }
    ctx.restore();
  }
  return canvas;
}

export async function preloadDocImages(doc: CanvasDoc): Promise<Map<string, HTMLImageElement | HTMLCanvasElement>> {
  const cache = new Map<string, HTMLImageElement | HTMLCanvasElement>();
  await Promise.all(
    doc.elements
      .filter((el) => el.type === 'image' && el.src)
      .map(async (el) => {
        try {
          const img = await loadImageEl(el.src!);
          cache.set(el.src!, img);
        } catch {
          const c = document.createElement('canvas');
          c.width = Math.max(40, el.width);
          c.height = Math.max(40, el.height);
          const cctx = c.getContext('2d')!;
          cctx.fillStyle = '#27272A';
          cctx.fillRect(0, 0, c.width, c.height);
          cctx.fillStyle = '#A1A1AA';
          cctx.font = '18px sans-serif';
          cctx.fillText('Image unavailable', 12, c.height / 2);
          cache.set(el.src!, c);
        }
      })
  );
  return cache;
}

export async function exportDoc(
  doc: CanvasDoc,
  width: number,
  height: number,
  background: string,
  format: 'png' | 'jpg',
  fileName: string,
  scale = 1
): Promise<void> {
  const outW = Math.round(width * scale);
  const outH = Math.round(height * scale);
  const cache = await preloadDocImages(doc);
  const baseCanvas = await renderDocToCanvas(doc, width, height, background, cache);
  let targetCanvas = baseCanvas;
  if (scale !== 1) {
    const scaled = document.createElement('canvas');
    scaled.width = outW;
    scaled.height = outH;
    const ctx = scaled.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(baseCanvas, 0, 0, outW, outH);
    targetCanvas = scaled;
  }
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => targetCanvas.toBlob(resolve, mime, 0.94));
  if (!blob) throw new Error('Could not generate the export file.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[^a-zA-Z0-9-_ ]/g, '') || 'poster'}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}

// Concurrency limiter (max 2 concurrent offscreen thumbnail renders to keep UI at 60fps)
let activeThumbJobs = 0;
const thumbWaiters: Array<() => void> = [];

async function runWithThumbSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeThumbJobs >= 2) {
    await new Promise<void>((resolve) => thumbWaiters.push(resolve));
  }
  activeThumbJobs++;
  try {
    return await task();
  } finally {
    activeThumbJobs--;
    const next = thumbWaiters.shift();
    if (next) next();
  }
}

export async function renderDocToDataUrl(
  doc: CanvasDoc,
  width: number,
  height: number,
  background: string,
  maxWidth: number,
  format: 'png' | 'jpg' | 'webp' = 'jpg',
  cacheKey?: string
): Promise<string> {
  if (cacheKey) {
    const cached = thumbDataUrlCache.get(cacheKey);
    if (cached) return cached;
  }

  return runWithThumbSlot(async () => {
    if (cacheKey) {
      const recheck = thumbDataUrlCache.get(cacheKey);
      if (recheck) return recheck;
    }
    const cache = await preloadDocImages(doc);
    const scale = Math.min(1, maxWidth / Math.max(1, width));
    const canvas = await renderDocToCanvas(doc, width, height, background, cache);
    const mime =
      format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
    let outUrl: string;
    if (scale < 1) {
      const small = document.createElement('canvas');
      small.width = Math.max(1, Math.round(width * scale));
      small.height = Math.max(1, Math.round(height * scale));
      const ctx = small.getContext('2d')!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, small.width, small.height);
      outUrl = small.toDataURL(mime, 0.86);
    } else {
      outUrl = canvas.toDataURL(mime, 0.9);
    }

    if (cacheKey) {
      if (thumbDataUrlCache.size >= MAX_THUMB_CACHE) {
        const oldest = thumbDataUrlCache.keys().next().value;
        if (oldest) thumbDataUrlCache.delete(oldest);
      }
      thumbDataUrlCache.set(cacheKey, outUrl);
    }
    return outUrl;
  });
}
