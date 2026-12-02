export async function logActivity(
  action: string,
  entityType: string,
  entityId: string | null,
  entityName: string,
  details = ''
): Promise<void> {
  try {
    await fetch('/api/activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, entityType, entityId, entityName, details }),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function uploadToMedia(
  file: Blob,
  folder: 'posters' | 'originals' | 'food' | 'branding' | 'templates' = 'posters',
  fileName?: string
): Promise<{ url: string | null; storageKey?: string | null; width?: number; height?: number; mimeType?: string; sizeBytes?: number; error: string | null }> {
  try {
    const form = new FormData();
    form.append('file', file, fileName || 'upload.png');
    form.append('folder', folder);
    const res = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) {
      return { url: null, error: data.error || 'Upload failed' };
    }
    return {
      url: data.url,
      storageKey: data.storageKey,
      width: data.width,
      height: data.height,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      error: null,
    };
  } catch (err) {
    return { url: null, error: err instanceof Error ? err.message : 'Upload failed' };
  }
}
