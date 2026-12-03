import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { STARTER_FOOD_IMAGES } from './food-seed';
import { STARTER_TEMPLATES } from './templates-seed';
import type { UserRole } from './types';

export function isLocalDevNoDb(): boolean {
  return !process.env.MONGODB_URI;
}

export function newDevId(): string {
  return crypto.randomBytes(12).toString('hex');
}

export interface DevProfile {
  _id: string;
  phone: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  active: boolean;
  isGuest?: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface DevStore {
  seedVersion: number;
  profiles: DevProfile[];
  sessions: Map<string, { tokenId: string; userId: string; expiresAt: number; revokedAt: number | null }>;
  branding: Record<string, any>;
  templates: Array<Record<string, any>>;
  templateVersions: Array<Record<string, any>>;
  posters: Array<Record<string, any>>;
  posterVersions: Array<Record<string, any>>;
  foodImages: Array<Record<string, any>>;
  schedules: Array<Record<string, any>>;
  activities: Array<Record<string, any>>;
  aiJobs: Array<Record<string, any>>;
  jwtSecret: string;
}

const CURRENT_SEED_VERSION = 14;
const g = globalThis as typeof globalThis & { __mcDevStore?: DevStore };

export function getDevStore(): DevStore {
  if (g.__mcDevStore) {
    // Sync newly added Midnight Cravings templates & Food Library assets on hot reload
    if ((g.__mcDevStore.seedVersion || 1) < CURRENT_SEED_VERSION) {
      const now = new Date().toISOString();
      const adminId = g.__mcDevStore.profiles[0]?._id || newDevId();

      for (const tpl of STARTER_TEMPLATES) {
        const existing = g.__mcDevStore.templates.find((t) => t.name === tpl.name);
        if (existing) {
          existing.layout = tpl.layout;
          existing.width = tpl.width;
          existing.height = tpl.height;
          existing.previewUrl = tpl.previewUrl || existing.previewUrl || null;
          existing.isFlatTemplate = Boolean(tpl.isFlatTemplate);
          existing.sourceImageUrl = tpl.previewUrl || existing.sourceImageUrl || null;
          existing.updatedAt = now;
        } else {
          g.__mcDevStore.templates.unshift({
            _id: newDevId(),
            name: tpl.name,
            category: tpl.category,
            width: tpl.width,
            height: tpl.height,
            layout: tpl.layout,
            previewUrl: tpl.previewUrl || null,
            isFlatTemplate: Boolean(tpl.isFlatTemplate),
            sourceImageUrl: tpl.previewUrl || null,
            favoriteBy: [],
            uploadedBy: { _id: adminId, name: 'Midnight Cravings Admin' },
            updatedBy: adminId,
            version: 1,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            deletedBy: null,
            scheduledPurgeAt: null,
          });
        }
      }

      const existingFoodUrls = new Set(g.__mcDevStore.foodImages.map((f) => f.url));
      for (const food of STARTER_FOOD_IMAGES) {
        if (!existingFoodUrls.has(food.url)) {
          g.__mcDevStore.foodImages.push({
            _id: newDevId(),
            name: food.name,
            category: food.category,
            tags: food.tags,
            url: food.url,
            mimeType: 'image/jpeg',
            uploadedBy: { _id: adminId, name: 'Midnight Cravings Admin' },
            createdAt: now,
            deletedAt: null,
          });
        }
      }

      g.__mcDevStore.branding.tagline = 'Delicious Food In your Town... · Halal Certified';
      g.__mcDevStore.branding.phone = '+91 7550033109 / 7550033209';
      g.__mcDevStore.branding.address = 'KKD Nagar, Chennai, 6th Block';
      g.__mcDevStore.branding.footer = 'Evening : 6.00 PM - Morning : 3.00 AM · Free Delivery Within 3KM · Swiggy & Zomato';
      g.__mcDevStore.seedVersion = CURRENT_SEED_VERSION;
    }
    return g.__mcDevStore;
  }

  const now = new Date().toISOString();
  const adminId = 'mc_admin_0001';
  const managerId = 'mc_manager_0002';

  const adminHash = bcrypt.hashSync('MidnightAdmin#2026', 8);
  const managerHash = bcrypt.hashSync('MidnightDemo#2026', 8);

  const templates = STARTER_TEMPLATES.map((tpl, idx) => ({
    _id: `mc_tpl_${String(idx + 1).padStart(2, '0')}`,
    name: tpl.name,
    category: tpl.category,
    width: tpl.width,
    height: tpl.height,
    layout: tpl.layout,
    previewUrl: tpl.previewUrl || null,
    isFlatTemplate: Boolean(tpl.isFlatTemplate),
    sourceImageUrl: tpl.previewUrl || null,
    favoriteBy: [] as string[],
    uploadedBy: { _id: adminId, name: 'Midnight Cravings Admin' },
    updatedBy: adminId,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    deletedBy: null,
    scheduledPurgeAt: null,
  }));

  const foodImages = STARTER_FOOD_IMAGES.map((food, idx) => ({
    _id: `mc_food_${String(idx + 1).padStart(2, '0')}`,
    name: food.name,
    category: food.category,
    tags: food.tags,
    url: food.url,
    mimeType: 'image/jpeg',
    uploadedBy: { _id: adminId, name: 'Midnight Cravings Admin' },
    createdAt: now,
    deletedAt: null,
  }));

  const firstTpl = templates[0];
  const samplePosterId = 'mc_poster_starter_01';

  const posters = [
    {
      _id: samplePosterId,
      title: 'Midnight Cravings Pure Veg Specials',
      status: 'draft',
      width: firstTpl.width,
      height: firstTpl.height,
      backgroundColor: firstTpl.layout.backgroundColor || '#0D1317',
      layout: JSON.parse(JSON.stringify(firstTpl.layout)),
      templateId: firstTpl._id,
      originalPosterUrl: null,
      previewUrl: null,
      aiJobId: null,
      publishAt: null,
      timezone: 'Asia/Kolkata',
      scheduleStatus: 'none',
      version: 1,
      createdBy: { _id: adminId, name: 'Midnight Cravings Admin' },
      updatedBy: { _id: adminId, name: 'Midnight Cravings Admin' },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      deletedBy: null,
      scheduledPurgeAt: null,
    },
  ];

  g.__mcDevStore = {
    seedVersion: CURRENT_SEED_VERSION,
    jwtSecret: crypto.createHash('sha256').update('midnight-cravings-studio-local-jwt-2026').digest('hex'),
    profiles: [
      {
        _id: adminId,
        phone: '+91 90000 00001',
        name: 'Midnight Cravings Admin',
        passwordHash: adminHash,
        role: 'admin',
        active: true,
        isGuest: false,
        createdAt: now,
        lastLoginAt: null,
      },
      {
        _id: managerId,
        phone: '+91 90000 00002',
        name: 'Client Manager',
        passwordHash: managerHash,
        role: 'client_manager',
        active: true,
        isGuest: false,
        createdAt: now,
        lastLoginAt: null,
      },
    ],
    sessions: new Map(),
    branding: {
      _id: newDevId(),
      restaurantName: 'Midnight Cravings',
      tagline: 'Delicious Food In your Town... · Halal Certified',
      logoUrl: null,
      phone: '+91 7550033109 / 7550033209',
      email: 'orders@midnightcravings.local',
      address: 'KKD Nagar, Chennai, 6th Block',
      socialMedia: {
        instagram: '@mid_night_cravings___',
        facebook: 'midnightcravingskitchen',
        website: 'https://midnightcravings.local',
      },
      colors: { primary: '#FACC15', secondary: '#09090B' },
      footer: 'Evening : 6.00 PM - Morning : 3.00 AM · Free Delivery Within 3KM · Swiggy & Zomato',
      updatedAt: now,
    },
    templates,
    templateVersions: [],
    posters,
    posterVersions: [
      {
        _id: newDevId(),
        posterId: samplePosterId,
        version: 1,
        title: 'Midnight Cravings Pure Veg Specials',
        status: 'draft',
        note: 'Starter poster in local preview mode',
        changedBy: { name: 'Midnight Cravings Admin' },
        createdAt: now,
      },
    ],
    foodImages,
    schedules: [],
    activities: [
      {
        _id: newDevId(),
        userId: { _id: adminId, name: 'Midnight Cravings Admin', role: 'admin' },
        userRole: 'admin',
        action: 'initialized',
        entityType: 'template',
        entityId: firstTpl._id,
        entityName: `${templates.length} Midnight Cravings templates & ${foodImages.length} food assets`,
        details: 'Loaded from Midnight Cravings catalog',
        createdAt: now,
      },
    ],
    aiJobs: [],
  };

  return g.__mcDevStore;
}
