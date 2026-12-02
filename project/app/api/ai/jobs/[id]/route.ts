import { NextResponse } from 'next/server';
import { AiAnalysisJob, Branding, Poster, PosterVersion } from '@/lib/models';
import { recordActivity, requireAuth } from '@/lib/auth-server';
import { uid } from '@/lib/canvas';
import { getDevStore, isLocalDevNoDb, newDevId } from '@/lib/dev-store';
import { readStoredObject, saveUploadedObject } from '@/lib/storage';
import type { CanvasElement } from '@/lib/types';
import { aiServiceUrl, runAnalysisJobInBackground } from '@/lib/ai-runner';
import { syncPosterLayersAndUsage } from '@/lib/poster-helpers';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    const job = getDevStore().aiJobs.find((j) => j.id === params.id);
    if (!job) return NextResponse.json({ error: 'Analysis job not found.' }, { status: 404 });
    return NextResponse.json({ job });
  }

  const job = await AiAnalysisJob.findById(params.id).lean();
  if (!job) return NextResponse.json({ error: 'Analysis job not found.' }, { status: 404 });

  const j = job as Record<string, any>;
  return NextResponse.json({
    job: {
      id: String(j._id),
      status: j.status,
      progress: j.progress,
      current_step: j.currentStep,
      original_url: j.originalUrl,
      working_url: j.workingUrl || null,
      inpainted_url: j.inpaintedUrl || null,
      width: j.width,
      height: j.height,
      palette: j.palette || [],
      ocr_results: j.ocrResults || [],
      regions: j.regions || [],
      warnings: j.warnings || [],
      provider_info: j.providerInfo || {},
      error: j.error || null,
      poster_id: j.posterId ? String(j.posterId) : null,
      created_at: j.createdAt,
      updated_at: j.updatedAt,
    },
  });
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json();

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const job = store.aiJobs.find((j) => j.id === params.id);
    if (!job) return NextResponse.json({ error: 'Analysis job not found.' }, { status: 404 });
    if (body.action === 'retry') {
      job.status = 'queued';
      job.progress = 5;
      job.current_step = 'Retrying AI analysis';
      job.error = null;
      void runAnalysisJobInBackground(job.id, job.storageKey);
      return NextResponse.json({ success: true });
    }
    if (body.action === 're_inpaint') {
      const stored = await readStoredObject(job.storageKey);
      if (!stored) return NextResponse.json({ error: 'Original file missing.' }, { status: 404 });
      const b64 = `data:${stored.mimeType};base64,${stored.buffer.toString('base64')}`;
      const res = await fetch(`${aiServiceUrl()}/v1/inpaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: b64, masks: Array.isArray(body.masks) ? body.masks : [] }),
      });
      if (!res.ok) return NextResponse.json({ error: 'Inpainting service failed.' }, { status: 502 });
      const out = await res.json();
      const buf = Buffer.from(out.inpainted_image_data_url.split(',')[1], 'base64');
      const saved = await saveUploadedObject('posters', buf, 'png', 'image/png');
      job.inpainted_url = saved.url;
      return NextResponse.json({ inpainted_url: saved.url, engine: out.engine });
    }
    if (body.action === 'build_poster') {
      const id = newDevId();
      const now = new Date().toISOString();
      const b = store.branding;
      const w = job.width || 1080;
      const h = job.height || 1350;
      const elements: CanvasElement[] = [
        {
          id: uid(),
          name: 'Reconstructed Background',
          roleTag: 'background',
          type: 'image',
          x: 0,
          y: 0,
          width: w,
          height: h,
          src: body.useOriginalAsBackground ? job.original_url : job.inpainted_url || job.original_url,
          fit: 'cover',
          rotation: 0,
          opacity: 1,
          locked: true,
          visible: true,
        },
        {
          id: uid(),
          name: 'Midnight Cravings Brand Name',
          roleTag: 'brand_name',
          type: 'text',
          x: 48,
          y: 36,
          width: w - 96,
          height: 52,
          text: String(b.restaurantName || 'MIDNIGHT CRAVINGS').toUpperCase(),
          fontSize: 34,
          fontFamily: 'Montserrat, sans-serif',
          fontWeight: 900,
          color: b.colors?.primary || '#FACC15',
          align: 'left',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        },
      ];
      if (body.replace?.foodImage && body.replacements?.foodImageUrl) {
        elements.push({
          id: uid(),
          name: 'Replacement Food Photo',
          roleTag: 'food_image',
          type: 'image',
          x: Math.round(w * 0.12),
          y: Math.round(h * 0.25),
          width: Math.round(w * 0.76),
          height: Math.round(h * 0.42),
          src: body.replacements.foodImageUrl,
          foodImageId: body.replacements.foodImageId || null,
          fit: 'cover',
          maskShape: 'rounded',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        });
      }
      if (body.replace?.dishName && body.replacements?.dishName) {
        elements.push({
          id: uid(),
          name: 'Dish Name',
          roleTag: 'dish_name',
          type: 'text',
          x: 60,
          y: Math.round(h * 0.72),
          width: w - 120,
          height: 64,
          text: body.replacements.dishName,
          fontSize: 48,
          fontFamily: 'Montserrat, sans-serif',
          fontWeight: 800,
          color: '#FFFFFF',
          align: 'left',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        });
      }
      if (body.replace?.price && body.replacements?.price) {
        elements.push({
          id: uid(),
          name: 'Price',
          roleTag: 'price',
          type: 'text',
          x: 60,
          y: Math.round(h * 0.8),
          width: 300,
          height: 64,
          text: body.replacements.price,
          fontSize: 54,
          fontFamily: 'Montserrat, sans-serif',
          fontWeight: 900,
          color: b.colors?.primary || '#FACC15',
          align: 'left',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        });
      }
      if (body.replace?.offer && body.replacements?.offer) {
        elements.push({
          id: uid(),
          name: 'Offer / Discount',
          roleTag: 'offer',
          type: 'text',
          x: 60,
          y: Math.round(h * 0.14),
          width: w - 120,
          height: 54,
          text: body.replacements.offer,
          fontSize: 34,
          fontFamily: 'Montserrat, sans-serif',
          fontWeight: 800,
          color: '#FFFFFF',
          textBackground: '#DC2626',
          align: 'center',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        });
      }
      if (body.replace?.description && body.replacements?.description) {
        elements.push({
          id: uid(),
          name: 'Description',
          roleTag: 'description',
          type: 'text',
          x: 60,
          y: Math.round(h * 0.87),
          width: w - 120,
          height: 60,
          text: body.replacements.description,
          fontSize: 26,
          fontFamily: 'Inter, sans-serif',
          fontWeight: 600,
          color: '#E4E4E7',
          align: 'left',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        });
      }
      store.posters.unshift({
        _id: id,
        title: String(body.title || 'Midnight Cravings AI Poster'),
        status: 'draft',
        width: w,
        height: h,
        backgroundColor: b.colors?.secondary || '#09090B',
        layout: { backgroundColor: b.colors?.secondary || '#09090B', elements },
        originalPosterUrl: job.original_url,
        aiJobId: job.id,
        version: 1,
        createdBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        updatedBy: { _id: auth.ctx.profile.id, name: auth.ctx.profile.name },
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      job.status = 'completed';
      job.poster_id = id;
      return NextResponse.json({ posterId: id }, { status: 201 });
    }
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  }

  const job = await AiAnalysisJob.findById(params.id);
  if (!job) return NextResponse.json({ error: 'Analysis job not found.' }, { status: 404 });

  if (body.action === 'retry') {
    job.status = 'queued';
    job.progress = 5;
    job.currentStep = 'Retrying AI analysis';
    job.error = null;
    await job.save();
    void runAnalysisJobInBackground(String(job._id), job.storageKey);
    return NextResponse.json({ success: true });
  }

  if (body.action === 're_inpaint') {
    const stored = await readStoredObject(job.storageKey);
    if (!stored) return NextResponse.json({ error: 'Original file missing.' }, { status: 404 });
    const b64 = `data:${stored.mimeType};base64,${stored.buffer.toString('base64')}`;
    const masks = Array.isArray(body.masks) ? body.masks : [];
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.AI_SERVICE_API_KEY) headers['x-api-key'] = process.env.AI_SERVICE_API_KEY;

    const res = await fetch(`${aiServiceUrl()}/v1/inpaint`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ image_base64: b64, masks }),
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Inpainting service failed.' }, { status: 502 });
    }
    const out = await res.json();
    const buf = Buffer.from(out.inpainted_image_data_url.split(',')[1], 'base64');
    const saved = await saveUploadedObject('posters', buf, 'png', 'image/png');
    job.inpaintedUrl = saved.url;
    await job.save();
    return NextResponse.json({ inpainted_url: saved.url, engine: out.engine });
  }

  if (body.action === 'build_poster') {
    const branding = (await Branding.findOne().lean()) as Record<string, any> | null;
    const brandName = branding?.restaurantName || 'Midnight Cravings';
    const primaryColor = branding?.colors?.primary || '#FACC15';
    const secondaryColor = branding?.colors?.secondary || '#09090B';
    const brandContact = [branding?.phone, branding?.socialMedia?.instagram, branding?.address]
      .filter(Boolean)
      .join(' · ');

    const width = job.width || 1080;
    const height = job.height || 1350;
    const elements: CanvasElement[] = [];

    // 1. Reconstructed background (or original if user chose to keep original)
    const bgSrc = body.useOriginalAsBackground ? job.originalUrl : job.inpaintedUrl || job.originalUrl;
    elements.push({
      id: uid(),
      name: 'Reconstructed Background',
      roleTag: 'background',
      type: 'image',
      x: 0,
      y: 0,
      width,
      height,
      src: bgSrc,
      fit: 'cover',
      rotation: 0,
      opacity: 1,
      locked: true,
      visible: true,
    });

    // 2. Selective promotional image replacement (food regions)
    const replaceFoodImage = Boolean(body.replace?.foodImage);
    const replacementFoodUrl = body.replacements?.foodImageUrl || null;
    const replacementFoodId = body.replacements?.foodImageId || null;

    const visualRegions = Array.isArray(body.regions) ? body.regions : job.regions || [];
    const foodRegion = visualRegions.find((r: any) => r.kind === 'food');
    if (replaceFoodImage && replacementFoodUrl) {
      const [fx, fy, fw, fh] = foodRegion?.bbox || [
        Math.round(width * 0.12),
        Math.round(height * 0.28),
        Math.round(width * 0.76),
        Math.round(height * 0.42),
      ];
      elements.push({
        id: uid(),
        name: 'Replacement Food Photo',
        roleTag: 'food_image',
        type: 'image',
        x: fx,
        y: fy,
        width: fw,
        height: fh,
        src: replacementFoodUrl,
        foodImageId: replacementFoodId,
        fit: 'cover',
        maskShape: 'rounded',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }

    // 3. Automatic Midnight Cravings branding replacement
    const ocrItems = Array.isArray(body.ocrResults) ? body.ocrResults : job.ocrResults || [];
    const brandHeaderBox = ocrItems.find((t: any) => t.category === 'brand_name')?.bbox || [
      Math.round(width * 0.06),
      Math.round(height * 0.04),
      Math.round(width * 0.65),
      56,
    ];
    elements.push({
      id: uid(),
      name: 'Midnight Cravings Brand Name',
      roleTag: 'brand_name',
      type: 'text',
      x: brandHeaderBox[0],
      y: brandHeaderBox[1],
      width: Math.max(280, brandHeaderBox[2]),
      height: Math.max(48, brandHeaderBox[3]),
      text: brandName.toUpperCase(),
      fontSize: Math.max(26, Math.round(brandHeaderBox[3] * 0.7)),
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 900,
      color: primaryColor,
      align: 'left',
      uppercase: true,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    });

    if (branding?.logoUrl) {
      elements.push({
        id: uid(),
        name: 'Midnight Cravings Logo',
        roleTag: 'brand_logo',
        type: 'image',
        x: Math.max(24, width - 170),
        y: 28,
        width: 130,
        height: 130,
        src: branding.logoUrl,
        fit: 'contain',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }

    // 4. Selective promotional text replacement vs preserving original text
    const replaceFlags = body.replace || {};
    const repValues = body.replacements || {};

    for (const item of ocrItems) {
      if (item.is_branding || item.category === 'brand_name' || item.category === 'brand_contact') {
        continue; // replaced automatically above/below
      }
      let finalText = item.text || '';
      if (item.category === 'dish_name' && replaceFlags.dishName && repValues.dishName) {
        finalText = repValues.dishName;
      } else if (item.category === 'price' && replaceFlags.price && repValues.price) {
        finalText = repValues.price;
      } else if (item.category === 'offer' && replaceFlags.offer && repValues.offer) {
        finalText = repValues.offer;
      } else if (item.category === 'description' && replaceFlags.description && repValues.description) {
        finalText = repValues.description;
      } else if (item.category === 'heading' && replaceFlags.dishName && repValues.headline) {
        finalText = repValues.headline;
      }
      if (!finalText) continue;

      const [tx, ty, tw, th] = item.bbox || [60, 200, 400, 60];
      elements.push({
        id: uid(),
        name: `Text (${item.category})`,
        roleTag: item.category,
        type: 'text',
        x: tx,
        y: ty,
        width: Math.max(160, tw),
        height: Math.max(40, th),
        text: finalText,
        fontSize: item.font_size_est || 40,
        fontFamily: 'Montserrat, sans-serif',
        fontWeight: item.category === 'price' || item.category === 'heading' ? 800 : 700,
        color: item.category === 'price' || item.category === 'offer' ? primaryColor : item.color_hex || '#FFFFFF',
        align: item.align || 'left',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        confidence: item.confidence,
      });
    }

    // Ensure user-entered replacements are still added even if OCR didn't detect a matching box
    const hasCat = (c: string) => ocrItems.some((i: any) => i.category === c && i.text);
    if (replaceFlags.dishName && repValues.dishName && !hasCat('dish_name')) {
      elements.push({
        id: uid(),
        name: 'Dish Name',
        roleTag: 'dish_name',
        type: 'text',
        x: Math.round(width * 0.08),
        y: Math.round(height * 0.72),
        width: Math.round(width * 0.62),
        height: 68,
        text: repValues.dishName,
        fontSize: 46,
        fontFamily: 'Montserrat, sans-serif',
        fontWeight: 800,
        color: '#FFFFFF',
        align: 'left',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }
    if (replaceFlags.price && repValues.price && !hasCat('price')) {
      elements.push({
        id: uid(),
        name: 'Price',
        roleTag: 'price',
        type: 'text',
        x: Math.round(width * 0.7),
        y: Math.round(height * 0.72),
        width: Math.round(width * 0.22),
        height: 70,
        text: repValues.price,
        fontSize: 52,
        fontFamily: 'Montserrat, sans-serif',
        fontWeight: 900,
        color: primaryColor,
        align: 'right',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }
    if (replaceFlags.offer && repValues.offer && !hasCat('offer')) {
      elements.push({
        id: uid(),
        name: 'Offer',
        roleTag: 'offer',
        type: 'text',
        x: Math.round(width * 0.08),
        y: Math.round(height * 0.14),
        width: Math.round(width * 0.84),
        height: 54,
        text: repValues.offer,
        fontSize: 34,
        fontFamily: 'Montserrat, sans-serif',
        fontWeight: 800,
        color: primaryColor,
        textBackground: secondaryColor,
        align: 'center',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }

    if (brandContact) {
      elements.push({
        id: uid(),
        name: 'Midnight Cravings Contact Footer',
        roleTag: 'brand_contact',
        type: 'text',
        x: Math.round(width * 0.06),
        y: Math.max(height - 76, 40),
        width: Math.round(width * 0.88),
        height: 44,
        text: brandContact,
        fontSize: 24,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 600,
        color: primaryColor,
        textBackground: secondaryColor,
        align: 'center',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      });
    }

    const posterTitle = String(body.title || `${brandName} AI Poster`).trim();
    const poster = await Poster.create({
      title: posterTitle,
      status: 'draft',
      width,
      height,
      backgroundColor: secondaryColor,
      layout: { backgroundColor: secondaryColor, elements },
      aiJobId: job._id,
      originalPosterUrl: job.originalUrl,
      version: 1,
      createdBy: auth.ctx.profile.id,
      updatedBy: auth.ctx.profile.id,
    });

    await PosterVersion.create({
      posterId: poster._id,
      version: 1,
      title: posterTitle,
      status: 'draft',
      width,
      height,
      backgroundColor: secondaryColor,
      layout: poster.layout,
      changedBy: auth.ctx.profile.id,
      note: 'Generated from AI Poster Analysis & Selective Replacement',
    });

    await syncPosterLayersAndUsage(String(poster._id), poster.layout);
    job.status = 'completed';
    job.posterId = poster._id;
    await job.save();

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'created from AI analysis',
      entityType: 'poster',
      entityId: String(poster._id),
      entityName: posterTitle,
    });

    return NextResponse.json({ posterId: String(poster._id) }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
