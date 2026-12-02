import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const profileSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'client_manager'], required: true, index: true },
    active: { type: Boolean, default: true, index: true },
    isGuest: { type: Boolean, default: false },
    lastLoginAt: Date,
    passwordUpdatedAt: Date,
    otpCodeHash: String,
    otpExpiresAt: Date,
  },
  { timestamps: true }
);

const userSessionSchema = new Schema(
  {
    tokenId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true, index: true },
    userAgent: String,
    ip: String,
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: Date,
  },
  { timestamps: true }
);

const brandingSchema = new Schema(
  {
    restaurantName: { type: String, default: 'Midnight Cravings' },
    tagline: { type: String, default: 'Late Night Flavor. Crafted Fresh.' },
    logoUrl: String,
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    socialMedia: {
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
      website: { type: String, default: '' },
    },
    colors: {
      primary: { type: String, default: '#FACC15' },
      secondary: { type: String, default: '#09090B' },
    },
    footer: { type: String, default: 'Order Now · Midnight Cravings' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
  },
  { timestamps: true }
);

const templateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true },
    previewUrl: String,
    width: { type: Number, default: 1080, min: 100, max: 6000 },
    height: { type: Number, default: 1080, min: 100, max: 6000 },
    layout: { type: Schema.Types.Mixed, default: { elements: [] } },
    isFlatTemplate: { type: Boolean, default: false },
    sourceImageUrl: String,
    favoriteBy: [{ type: Schema.Types.ObjectId, ref: 'Profile' }],
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    version: { type: Number, default: 1 },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    scheduledPurgeAt: { type: Date, default: null },
  },
  { timestamps: true }
);
templateSchema.index({ deletedAt: 1, updatedAt: -1 });
templateSchema.index({ name: 'text', category: 1 });

const templateVersionSchema = new Schema(
  {
    templateId: { type: Schema.Types.ObjectId, ref: 'Template', required: true, index: true },
    version: { type: Number, required: true },
    name: String,
    category: String,
    width: Number,
    height: Number,
    layout: { type: Schema.Types.Mixed, default: {} },
    changedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    note: String,
  },
  { timestamps: true }
);

const posterSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: ['draft', 'final'], default: 'draft', index: true },
    width: { type: Number, default: 1080, min: 100, max: 6000 },
    height: { type: Number, default: 1350, min: 100, max: 6000 },
    backgroundColor: { type: String, default: '#09090B' },
    layout: { type: Schema.Types.Mixed, default: { elements: [] } },
    templateId: { type: Schema.Types.ObjectId, ref: 'Template', default: null },
    aiJobId: { type: Schema.Types.ObjectId, ref: 'AiAnalysisJob', default: null },
    originalPosterUrl: String,
    previewUrl: String,
    publishAt: { type: Date, default: null },
    timezone: { type: String, default: 'Asia/Kolkata' },
    scheduleStatus: {
      type: String,
      enum: ['none', 'scheduled', 'reminder_ready', 'cancelled'],
      default: 'none',
    },
    version: { type: Number, default: 1 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    scheduledPurgeAt: { type: Date, default: null },
  },
  { timestamps: true }
);
posterSchema.index({ deletedAt: 1, updatedAt: -1 });
posterSchema.index({ status: 1, deletedAt: 1 });
posterSchema.index({ scheduledPurgeAt: 1 });

const posterVersionSchema = new Schema(
  {
    posterId: { type: Schema.Types.ObjectId, ref: 'Poster', required: true, index: true },
    version: { type: Number, required: true },
    title: String,
    status: String,
    width: Number,
    height: Number,
    backgroundColor: String,
    layout: { type: Schema.Types.Mixed, default: {} },
    changedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    note: String,
  },
  { timestamps: true }
);

const posterLayerSchema = new Schema(
  {
    posterId: { type: Schema.Types.ObjectId, ref: 'Poster', required: true, index: true },
    layerId: { type: String, required: true },
    type: { type: String, enum: ['text', 'image', 'shape'], required: true },
    roleTag: { type: String, default: 'general' },
    order: { type: Number, default: 0 },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
posterLayerSchema.index({ posterId: 1, order: 1 });

const foodImageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', index: true },
    tags: [{ type: String }],
    url: { type: String, required: true },
    storageKey: String,
    mimeType: String,
    sizeBytes: Number,
    width: Number,
    height: Number,
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    usageCount: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    scheduledPurgeAt: { type: Date, default: null },
  },
  { timestamps: true }
);
foodImageSchema.index({ deletedAt: 1, createdAt: -1 });

const aiAnalysisJobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true, index: true },
    status: {
      type: String,
      enum: [
        'queued',
        'uploading',
        'preprocessing',
        'detecting_text',
        'detecting_objects',
        'reconstructing_background',
        'creating_layers',
        'ready_for_review',
        'completed',
        'failed',
      ],
      default: 'queued',
      index: true,
    },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    currentStep: { type: String, default: 'Queued for AI analysis' },
    originalUrl: { type: String, required: true },
    storageKey: { type: String, required: true },
    workingUrl: String,
    inpaintedUrl: String,
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    mimeType: String,
    palette: [{ type: String }],
    ocrResults: { type: Schema.Types.Mixed, default: [] },
    regions: { type: Schema.Types.Mixed, default: [] },
    warnings: [{ type: String }],
    providerInfo: { type: Schema.Types.Mixed, default: {} },
    error: String,
    attempts: { type: Number, default: 0 },
    posterId: { type: Schema.Types.ObjectId, ref: 'Poster', default: null },
  },
  { timestamps: true }
);

const scheduledPostSchema = new Schema(
  {
    posterId: { type: Schema.Types.ObjectId, ref: 'Poster', required: true, index: true },
    publishAt: { type: Date, required: true, index: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    status: {
      type: String,
      enum: ['scheduled', 'reminder_ready', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    history: [
      {
        action: String,
        at: { type: Date, default: Date.now },
        by: { type: Schema.Types.ObjectId, ref: 'Profile' },
        note: String,
      },
    ],
  },
  { timestamps: true }
);

const exportJobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true, index: true },
    posterIds: [{ type: Schema.Types.ObjectId, ref: 'Poster' }],
    format: { type: String, enum: ['png', 'jpg', 'zip'], required: true },
    scale: { type: Number, default: 1 },
    status: { type: String, enum: ['queued', 'processing', 'completed', 'failed'], default: 'queued' },
    outputUrl: String,
    error: String,
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const trashItemSchema = new Schema(
  {
    entityType: { type: String, enum: ['poster', 'template', 'food_image'], required: true, index: true },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true },
    category: String,
    deletedBy: { type: Schema.Types.ObjectId, ref: 'Profile' },
    deletedAt: { type: Date, required: true, default: Date.now },
    scheduledPurgeAt: { type: Date, required: true, index: true },
    restoredAt: { type: Date, default: null },
    purgedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
trashItemSchema.index({ entityType: 1, entityId: 1 });

const activitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    userRole: { type: String, enum: ['admin', 'client_manager'] },
    action: { type: String, required: true },
    entityType: { type: String, required: true, index: true },
    entityId: String,
    entityName: String,
    details: String,
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
activitySchema.index({ createdAt: -1 });

const backgroundJobSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['ai_analysis', 'trash_cleanup', 'schedule_reminder', 'bulk_export'],
      required: true,
      index: true,
    },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'failed'],
      default: 'queued',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: String,
    runAt: { type: Date, default: Date.now, index: true },
    lockedAt: Date,
  },
  { timestamps: true }
);

export const Profile = mongoose.models.Profile || mongoose.model('Profile', profileSchema);
export const UserSession = mongoose.models.UserSession || mongoose.model('UserSession', userSessionSchema);
export const Branding = mongoose.models.Branding || mongoose.model('Branding', brandingSchema);
export const Template = mongoose.models.Template || mongoose.model('Template', templateSchema);
export const TemplateVersion =
  mongoose.models.TemplateVersion || mongoose.model('TemplateVersion', templateVersionSchema);
export const Poster = mongoose.models.Poster || mongoose.model('Poster', posterSchema);
export const PosterVersion =
  mongoose.models.PosterVersion || mongoose.model('PosterVersion', posterVersionSchema);
export const PosterLayer =
  mongoose.models.PosterLayer || mongoose.model('PosterLayer', posterLayerSchema);
export const FoodImage = mongoose.models.FoodImage || mongoose.model('FoodImage', foodImageSchema);
export const AiAnalysisJob =
  mongoose.models.AiAnalysisJob || mongoose.model('AiAnalysisJob', aiAnalysisJobSchema);
export const ScheduledPost =
  mongoose.models.ScheduledPost || mongoose.model('ScheduledPost', scheduledPostSchema);
export const ExportJob = mongoose.models.ExportJob || mongoose.model('ExportJob', exportJobSchema);
export const TrashItem = mongoose.models.TrashItem || mongoose.model('TrashItem', trashItemSchema);
export const Activity = mongoose.models.Activity || mongoose.model('Activity', activitySchema);
export const BackgroundJob =
  mongoose.models.BackgroundJob || mongoose.model('BackgroundJob', backgroundJobSchema);

export type ProfileDocument = InferSchemaType<typeof profileSchema> & { _id: mongoose.Types.ObjectId };
