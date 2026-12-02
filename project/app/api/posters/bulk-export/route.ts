import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ExportJob } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { isLocalDevNoDb } from '@/lib/dev-store';
import { sanitizeSegment } from '@/lib/security';
import { buildZipArchive } from '@/lib/zip';

const bulkExportSchema = z.object({
  files: z
    .array(
      z.object({
        posterId: z.string().optional(),
        fileName: z.string().min(1).max(160),
        dataUrl: z.string().startsWith('data:image/'),
      })
    )
    .min(1)
    .max(50),
  format: z.enum(['png', 'jpg']).default('png'),
  scale: z.number().min(0.5).max(4).default(1),
});

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = bulkExportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid bulk export payload.' }, { status: 400 });
    }

    const entries = parsed.data.files.map((item, idx) => {
      const base64Part = item.dataUrl.split(',')[1] || '';
      const data = Buffer.from(base64Part, 'base64');
      const safeName = sanitizeSegment(item.fileName) || `poster_${idx + 1}`;
      const ext = parsed.data.format;
      const finalName = safeName.toLowerCase().endsWith(`.${ext}`) ? safeName : `${safeName}.${ext}`;
      return { name: finalName, data };
    });

    const zipBuffer = buildZipArchive(entries);

    if (!isLocalDevNoDb()) {
      await ExportJob.create({
        userId: auth.ctx.profile.id,
        posterIds: parsed.data.files.map((f) => f.posterId).filter(Boolean),
        format: 'zip',
        scale: parsed.data.scale,
        status: 'completed',
      }).catch(() => {});
    }

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'bulk exported',
      entityType: 'poster',
      entityName: `${entries.length} posters (ZIP)`,
      details: `${parsed.data.format.toUpperCase()} · ${parsed.data.scale}x`,
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="midnight-cravings-posters-${Date.now()}.zip"`,
        'Content-Length': String(zipBuffer.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Bulk export failed.' },
      { status: 500 }
    );
  }
}
