CREATE TABLE public.map_collections (
 story_id uuid PRIMARY KEY REFERENCES public.stories(id) ON DELETE CASCADE,
 picture_url text NOT NULL DEFAULT '',
 map_image_url text NOT NULL DEFAULT '',
 show_travel_path boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.map_collections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_collections TO authenticated;
GRANT ALL ON public.map_collections TO service_role;
ALTER TABLE public.map_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY collections_public_read ON public.map_collections FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY collections_admin_write ON public.map_collections FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
ALTER TABLE public.map_locations ADD COLUMN clock_year integer DEFAULT NULL;
ALTER TABLE public.map_locations ADD CONSTRAINT map_clock_year_range CHECK (clock_year IS NULL OR clock_year BETWEEN 1 AND 9999);
CREATE OR REPLACE FUNCTION public.map_media_reference(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT _path <> '' AND (
 EXISTS (SELECT 1 FROM public.map_settings WHERE id = 'map' AND map_image_url = _path)
 OR EXISTS (SELECT 1 FROM public.map_locations WHERE scene_image_url = _path OR stamp_image_url = _path)
 OR EXISTS (SELECT 1 FROM public.map_collections WHERE picture_url = _path OR map_image_url = _path)
 );
$function$;