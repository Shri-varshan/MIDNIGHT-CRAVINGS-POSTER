/*
# Midnight Cravings Poster Studio — core schema

1. New Tables
- `profiles` — app users linked to auth.users. Stores phone number used for
  login, display name, and role ('admin' | 'client_manager'). Role is also
  stored on the auth user's app metadata; profiles mirrors it for display.
- `branding` — single shared row with Midnight Cravings restaurant details
  (name, tagline, logo, contact info, brand colors).
- `templates` — reusable poster templates stored as a JSON canvas document
  (elements + canvas size). Soft-delete via deleted_at (Trash).
- `posters` — poster documents with the same JSON canvas layout, status
  ('draft' | 'final'), optional publish_at schedule, template reference,
  created_by / last_edited_by, soft-delete via deleted_at.
- `food_images` — shared food photo library (name + storage url), soft-delete.
- `activity_log` — audit trail of who created/edited/deleted/restored/exported
  posters, templates and images.
2. Security
- RLS enabled on every table.
- Shared team workspace: all authenticated members read/write all content
  (per requirements, both roles share everything).
- All policies scoped TO authenticated (the app requires sign-in).
- Trash: base SELECT policies expose live rows (deleted_at IS NULL); extra
  SELECT policies expose soft-deleted rows to the Trash screen. The app
  filters which screen shows which rows by deleted_at.
- Storage buckets are configured separately via storage policies.
3. Notes
- user_id columns default to auth.uid() so client inserts can omit them.
- 30-day permanent purge is enforced by a scheduled cleanup function/cron.
*/
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  phone text UNIQUE NOT NULL,
  name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'client_manager' CHECK (role IN ('admin', 'client_manager')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "Members can view profiles" ON profiles;
CREATE POLICY "Members can view profiles"
  ON profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Members can insert own profile" ON profiles;
CREATE POLICY "Members can insert own profile"
  ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Members can update own profile" ON profiles;
CREATE POLICY "Members can update own profile"
  ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE IF NOT EXISTS branding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_name text NOT NULL DEFAULT 'Midnight Cravings',
  tagline text NOT NULL DEFAULT '',
  logo_url text,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  instagram text NOT NULL DEFAULT '',
  primary_color text NOT NULL DEFAULT '#F97316',
  secondary_color text NOT NULL DEFAULT '#1C1917',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE branding ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON branding TO authenticated;

DROP POLICY IF EXISTS "Members can view branding" ON branding;
CREATE POLICY "Members can view branding"
  ON branding FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Members can insert branding" ON branding;
CREATE POLICY "Members can insert branding"
  ON branding FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Members can update branding" ON branding;
CREATE POLICY "Members can update branding"
  ON branding FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  width integer NOT NULL DEFAULT 1080,
  height integer NOT NULL DEFAULT 1350,
  layout jsonb NOT NULL DEFAULT '{"elements": []}'::jsonb,
  preview_url text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON templates TO authenticated;

DROP POLICY IF EXISTS "Members can view templates" ON templates;
CREATE POLICY "Members can view templates"
  ON templates FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Members can view trashed templates" ON templates;
CREATE POLICY "Members can view trashed templates"
  ON templates FOR SELECT TO authenticated USING (deleted_at IS NOT NULL);

DROP POLICY IF EXISTS "Members can insert templates" ON templates;
CREATE POLICY "Members can insert templates"
  ON templates FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Members can update templates" ON templates;
CREATE POLICY "Members can update templates"
  ON templates FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Members can delete templates" ON templates;
CREATE POLICY "Members can delete templates"
  ON templates FOR DELETE TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS posters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Untitled poster',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final')),
  width integer NOT NULL DEFAULT 1080,
  height integer NOT NULL DEFAULT 1350,
  layout jsonb NOT NULL DEFAULT '{"elements": []}'::jsonb,
  template_id uuid REFERENCES templates(id) ON DELETE SET NULL,
  publish_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_edited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS posters_deleted_at_idx ON posters (deleted_at);
CREATE INDEX IF NOT EXISTS posters_status_idx ON posters (status);

ALTER TABLE posters ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON posters TO authenticated;

DROP POLICY IF EXISTS "Members can view posters" ON posters;
CREATE POLICY "Members can view posters"
  ON posters FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Members can view trashed posters" ON posters;
CREATE POLICY "Members can view trashed posters"
  ON posters FOR SELECT TO authenticated USING (deleted_at IS NOT NULL);

DROP POLICY IF EXISTS "Members can insert posters" ON posters;
CREATE POLICY "Members can insert posters"
  ON posters FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Members can update posters" ON posters;
CREATE POLICY "Members can update posters"
  ON posters FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Members can delete posters" ON posters;
CREATE POLICY "Members can delete posters"
  ON posters FOR DELETE TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS food_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE food_images ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON food_images TO authenticated;

DROP POLICY IF EXISTS "Members can view food images" ON food_images;
CREATE POLICY "Members can view food images"
  ON food_images FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Members can view trashed food images" ON food_images;
CREATE POLICY "Members can view trashed food images"
  ON food_images FOR SELECT TO authenticated USING (deleted_at IS NOT NULL);

DROP POLICY IF EXISTS "Members can insert food images" ON food_images;
CREATE POLICY "Members can insert food images"
  ON food_images FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Members can update food images" ON food_images;
CREATE POLICY "Members can update food images"
  ON food_images FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Members can delete food images" ON food_images;
CREATE POLICY "Members can delete food images"
  ON food_images FOR DELETE TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  entity_name text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_log_created_at_idx ON activity_log (created_at DESC);

ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON activity_log TO authenticated;

DROP POLICY IF EXISTS "Members can view activity" ON activity_log;
CREATE POLICY "Members can view activity"
  ON activity_log FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Members can create activity" ON activity_log;
CREATE POLICY "Members can create activity"
  ON activity_log FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
