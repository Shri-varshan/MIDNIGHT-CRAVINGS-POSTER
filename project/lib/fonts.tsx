'use client';

import { useEffect } from 'react';

const FONTS = [
  'Montserrat:wght@400;600;700;800;900',
  'Poppins:wght@400;600;700;800',
  'Playfair+Display:wght@400;600;700;800',
  'Bebas+Neue:wght@400;700',
  'Inter:wght@400;600;700;800',
];

export function loadPosterFonts(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('mc-poster-fonts')) return;
  const link = document.createElement('link');
  link.id = 'mc-poster-fonts';
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${FONTS.map((f) => `family=${f}`).join('&')}&display=swap`;
  document.head.appendChild(link);
}

export function PosterFontLoader() {
  useEffect(() => {
    loadPosterFonts();
  }, []);
  return null;
}
