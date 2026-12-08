ALTER TABLE public.site_settings ADD COLUMN slides jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE OR REPLACE FUNCTION public.published_media_reference(_path text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
SELECT EXISTS(
  SELECT 1 FROM public.story_translations t JOIN public.stories s ON s.id = t.story_id
  WHERE t.status = 'published' AND (
      _path = coalesce(nullif(t.cover_path, ''), s.cover_path) OR _path = t.audio_path OR _path = t.video_path
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(t.units) x
        JOIN LATERAL (SELECT y FROM jsonb_array_elements(s.units) y WHERE y->>'id' = x->>'id') shared ON true
        WHERE _path = coalesce(nullif(x->>'image_path', ''), y->>'image_path') OR _path = y->>'image_portrait_path'))
) OR EXISTS(SELECT 1 FROM public.site_settings st, jsonb_each(st.logos) l WHERE l.value->>'path' = _path)
  OR EXISTS(SELECT 1 FROM public.site_settings st, jsonb_array_elements(st.slides) sl WHERE _path <> '' AND sl->>'path' = _path);
$function$;