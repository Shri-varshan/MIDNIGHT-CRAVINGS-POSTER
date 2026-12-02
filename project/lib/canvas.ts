import type { CanvasDoc, CanvasElement } from './types';

export function uid(): string {
  return `el_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function emptyDoc(): CanvasDoc {
  return { elements: [] };
}

export function docFromLayout(layout: unknown): CanvasDoc {
  if (layout && typeof layout === 'object' && Array.isArray((layout as CanvasDoc).elements)) {
    return { elements: (layout as CanvasDoc).elements.map(cloneElement) };
  }
  return emptyDoc();
}

export function cloneElement(el: CanvasElement): CanvasElement {
  return { ...el };
}

export function baseElement(type: CanvasElement['type'], x: number, y: number): CanvasElement {
  return {
    id: uid(),
    type,
    x,
    y,
    width: type === 'text' ? 480 : 320,
    height: type === 'text' ? 60 : 320,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
  };
}

export function makeText(x: number, y: number, text: string, overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
    ...baseElement('text', x, y),
    text,
    fontSize: 44,
    fontFamily: 'Montserrat, sans-serif',
    fontWeight: 700,
    color: '#1C1917',
    align: 'left',
    lineHeight: 1.2,
    uppercase: false,
    ...overrides,
  };
}

export function makeImage(x: number, y: number, src: string, overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
    ...baseElement('image', x, y),
    src,
    fit: 'cover',
    ...overrides,
  };
}

export function makeShape(
  x: number,
  y: number,
  overrides: Partial<CanvasElement> = {}
): CanvasElement {
  return {
    ...baseElement('shape', x, y),
    shape: 'rect',
    fill: '#F97316',
    radius: 0,
    ...overrides,
  };
}

export function textColorOn(bg: string): string {
  // Simple luminance check to keep text readable on colored chips.
  const hex = bg.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#1C1917' : '#FFFFFF';
}

export function normalizeHex(input: string, fallback = '#000000'): string {
  const v = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  }
  return fallback;
}

export const FONT_OPTIONS = [
  'Montserrat, sans-serif',
  'Poppins, sans-serif',
  'Playfair Display, serif',
  'Bebas Neue, sans-serif',
  'Inter, sans-serif',
  'Georgia, serif',
  'Courier New, monospace',
] as const;

export const FONT_LABELS: Record<string, string> = {
  'Montserrat, sans-serif': 'Montserrat',
  'Poppins, sans-serif': 'Poppins',
  'Playfair Display, serif': 'Playfair Display',
  'Bebas Neue, sans-serif': 'Bebas Neue',
  'Inter, sans-serif': 'Inter',
  'Georgia, serif': 'Georgia',
  'Courier New, monospace': 'Courier New',
};
