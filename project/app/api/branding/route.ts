import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Branding } from '@/lib/models';
import { recordActivity, requireAdmin, requireAuth } from '@/lib/auth-server';
import { getDevStore, isLocalDevNoDb } from '@/lib/dev-store';

const brandingSchema = z.object({
  restaurant_name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(200).default(''),
  logo_url: z.string().nullable().optional(),
  phone: z.string().trim().max(40).default(''),
  email: z.string().trim().max(120).default(''),
  address: z.string().trim().max(240).default(''),
  website: z.string().trim().max(200).default(''),
  instagram: z.string().trim().max(120).default(''),
  facebook: z.string().trim().max(120).default(''),
  footer: z.string().trim().max(200).default(''),
  primary_color: z.string().trim().max(20).default('#FACC15'),
  secondary_color: z.string().trim().max(20).default('#09090B'),
});

function serializeBranding(doc: Record<string, any>) {
  return {
    id: String(doc._id),
    restaurant_name: doc.restaurantName || 'Midnight Cravings',
    tagline: doc.tagline || '',
    logo_url: doc.logoUrl || null,
    phone: doc.phone || '',
    email: doc.email || '',
    address: doc.address || '',
    website: doc.socialMedia?.website || '',
    instagram: doc.socialMedia?.instagram || '',
    facebook: doc.socialMedia?.facebook || '',
    footer: doc.footer || '',
    primary_color: doc.colors?.primary || '#FACC15',
    secondary_color: doc.colors?.secondary || '#09090B',
    updated_at: doc.updatedAt,
  };
}

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (isLocalDevNoDb()) {
    return NextResponse.json({ branding: serializeBranding(getDevStore().branding) });
  }

  let doc = await Branding.findOne().lean();
  if (!doc) {
    doc = await Branding.create({
      restaurantName: 'Midnight Cravings',
      tagline: 'Late Night Flavor. Crafted Fresh.',
      colors: { primary: '#FACC15', secondary: '#09090B' },
      footer: 'Order Now · Midnight Cravings',
    });
  }
  return NextResponse.json({ branding: serializeBranding(doc as Record<string, any>) });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = brandingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid branding details.' },
        { status: 400 }
      );
    }

    const d = parsed.data;

    if (isLocalDevNoDb()) {
      const b = getDevStore().branding;
      b.restaurantName = d.restaurant_name;
      b.tagline = d.tagline;
      b.logoUrl = d.logo_url ?? b.logoUrl;
      b.phone = d.phone;
      b.email = d.email;
      b.address = d.address;
      b.socialMedia = { instagram: d.instagram, facebook: d.facebook, website: d.website };
      b.colors = { primary: d.primary_color, secondary: d.secondary_color };
      b.footer = d.footer;
      b.updatedAt = new Date().toISOString();
      await recordActivity({
        userId: auth.ctx.profile.id,
        userRole: auth.ctx.profile.role,
        action: 'updated branding',
        entityType: 'branding',
        entityId: String(b._id),
        entityName: b.restaurantName,
      });
      return NextResponse.json({ branding: serializeBranding(b) });
    }

    let doc = await Branding.findOne();
    if (!doc) doc = new Branding({});

    doc.restaurantName = d.restaurant_name;
    doc.tagline = d.tagline;
    doc.logoUrl = d.logo_url ?? doc.logoUrl;
    doc.phone = d.phone;
    doc.email = d.email;
    doc.address = d.address;
    doc.socialMedia = { instagram: d.instagram, facebook: d.facebook, website: d.website };
    doc.colors = { primary: d.primary_color, secondary: d.secondary_color };
    doc.footer = d.footer;
    doc.updatedBy = auth.ctx.profile.id;
    await doc.save();

    await recordActivity({
      userId: auth.ctx.profile.id,
      userRole: auth.ctx.profile.role,
      action: 'updated branding',
      entityType: 'branding',
      entityId: String(doc._id),
      entityName: doc.restaurantName,
    });

    return NextResponse.json({ branding: serializeBranding(doc.toObject()) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to save branding.' },
      { status: 500 }
    );
  }
}
