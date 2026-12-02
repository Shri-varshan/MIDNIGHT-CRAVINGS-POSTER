/*
# Create media storage bucket + access policies

1. Storage changes
- Creates a public bucket named `media` used for all app uploads: food photos,
  template previews, reference poster uploads, and the restaurant logo.
- Adds RLS policies on storage.objects so signed-in members can upload, read,
  update and delete objects in the `media` bucket. Unauthenticated visitors
  can read (public poster images served via CDN) but cannot write.
*/
INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Members can upload media" ON storage.objects;
CREATE POLICY "Members can upload media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'media');

DROP POLICY IF EXISTS "Members can read media" ON storage.objects;
CREATE POLICY "Members can read media"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Public can read media" ON storage.objects;
CREATE POLICY "Public can read media"
  ON storage.objects FOR SELECT TO anon, public
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Members can update media" ON storage.objects;
CREATE POLICY "Members can update media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'media') WITH CHECK (bucket_id = 'media');

DROP POLICY IF EXISTS "Members can delete media" ON storage.objects;
CREATE POLICY "Members can delete media"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'media');
