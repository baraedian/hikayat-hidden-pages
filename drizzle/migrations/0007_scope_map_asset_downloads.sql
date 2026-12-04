CREATE OR REPLACE FUNCTION public.map_media_reference(_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT _path <> '' AND (
    EXISTS (
      SELECT 1 FROM public.map_settings
      WHERE id = 'map' AND map_image_url = _path
    )
    OR EXISTS (
      SELECT 1 FROM public.map_locations
      WHERE scene_image_url = _path OR stamp_image_url = _path
    )
  );
$$;

REVOKE ALL ON FUNCTION public.map_media_reference(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.map_media_reference(text) TO anon, authenticated, service_role;

DROP POLICY map_assets_public_read ON storage.objects;
CREATE POLICY map_assets_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'map-assets' AND public.map_media_reference(name));

CREATE POLICY map_assets_admin_read ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'map-assets' AND public.has_role(auth.uid(), 'admin'));