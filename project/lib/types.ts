export type UserRole = 'admin' | 'client_manager';
export type PosterStatus = 'draft' | 'final';
export type ElementType = 'text' | 'image' | 'shape';

export type ElementRoleTag =
  | 'heading'
  | 'subheading'
  | 'dish_name'
  | 'price'
  | 'offer'
  | 'description'
  | 'brand_name'
  | 'brand_logo'
  | 'brand_contact'
  | 'food_image'
  | 'background'
  | 'decorative'
  | 'general';

export interface CanvasElement {
  id: string;
  type: ElementType;
  name?: string;
  roleTag?: ElementRoleTag;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  // text
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  color?: string;
  textBackground?: string;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  letterSpacing?: number;
  uppercase?: boolean;
  // image
  src?: string;
  alt?: string;
  fit?: 'cover' | 'contain';
  maskShape?: 'none' | 'circle' | 'rounded';
  foodImageId?: string | null;
  cropX?: number;
  cropY?: number;
  cropWidth?: number;
  cropHeight?: number;
  // shape & styling
  shape?: 'rect' | 'ellipse';
  fill?: string;
  radius?: number;
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  // AI provenance
  confidence?: number;
  sourceRegionId?: string;
}

export interface CanvasDoc {
  backgroundColor?: string;
  elements: CanvasElement[];
  fabricJson?: Record<string, unknown> | null;
}

export interface Profile {
  id: string;
  phone: string;
  name: string;
  role: UserRole;
  active: boolean;
  created_at?: string;
  last_login_at?: string | null;
}

export interface Branding {
  id: string;
  restaurant_name: string;
  tagline: string;
  logo_url: string | null;
  phone: string;
  email: string;
  address: string;
  website: string;
  instagram: string;
  facebook: string;
  footer: string;
  primary_color: string;
  secondary_color: string;
  updated_at: string;
}

export interface TemplateRow {
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  layout: CanvasDoc;
  preview_url: string | null;
  is_flat_template?: boolean;
  source_image_url?: string | null;
  is_favorite?: boolean;
  version?: number;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  scheduled_purge_at?: string | null;
}

export interface PosterRow {
  id: string;
  title: string;
  status: PosterStatus;
  width: number;
  height: number;
  layout: CanvasDoc;
  background_color?: string;
  template_id: string | null;
  original_poster_url?: string | null;
  preview_url?: string | null;
  ai_job_id?: string | null;
  publish_at: string | null;
  timezone?: string | null;
  schedule_status?: 'none' | 'scheduled' | 'reminder_ready' | 'cancelled';
  version?: number;
  created_by: string | null;
  created_by_name?: string | null;
  last_edited_by: string | null;
  last_edited_by_name?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  scheduled_purge_at?: string | null;
}

export interface FoodImage {
  id: string;
  name: string;
  category: string;
  tags?: string[];
  url: string;
  mime_type?: string;
  size_bytes?: number;
  width?: number;
  height?: number;
  usage_count?: number;
  used_in_posters?: Array<{ id: string; title: string }>;
  uploaded_by: string | null;
  uploaded_by_name?: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface ActivityRow {
  id: string;
  user_id: string | null;
  user_role?: UserRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string;
  details: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  profile?: { name: string; role?: UserRole } | null;
}

export interface DetectedTextRegion {
  id: string;
  text: string;
  bbox: [number, number, number, number]; // [x, y, width, height]
  confidence: number;
  orientation: number;
  reading_order: number;
  category: ElementRoleTag;
  is_branding: boolean;
  font_size_est: number;
  color_hex: string;
  align: 'left' | 'center' | 'right';
}

export interface DetectedVisualRegion {
  id: string;
  kind: 'food' | 'logo' | 'price_badge' | 'decorative' | 'background';
  bbox: [number, number, number, number];
  confidence: number;
  mask_polygon?: Array<[number, number]>;
  crop_url?: string | null;
  dominant_color?: string;
}

export interface AiAnalysisJobRow {
  id: string;
  status:
    | 'queued'
    | 'uploading'
    | 'preprocessing'
    | 'detecting_text'
    | 'detecting_objects'
    | 'reconstructing_background'
    | 'creating_layers'
    | 'ready_for_review'
    | 'completed'
    | 'failed';
  progress: number;
  current_step: string;
  original_url: string;
  working_url?: string | null;
  inpainted_url?: string | null;
  width: number;
  height: number;
  palette: string[];
  ocr_results: DetectedTextRegion[];
  regions: DetectedVisualRegion[];
  warnings: string[];
  provider_info: Record<string, unknown>;
  error?: string | null;
  poster_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScheduledPostRow {
  id: string;
  poster_id: string;
  poster_title: string;
  poster_status: PosterStatus;
  publish_at: string;
  timezone: string;
  status: 'scheduled' | 'reminder_ready' | 'cancelled';
  notes: string;
  created_by_name?: string;
  history: Array<{ action: string; at: string; by?: string; note?: string }>;
}

export interface TrashItemRow {
  id: string;
  entity_type: 'poster' | 'template' | 'food_image';
  entity_id: string;
  title: string;
  category?: string;
  deleted_by_name: string;
  deleted_at: string;
  scheduled_purge_at: string;
  days_remaining: number;
}
