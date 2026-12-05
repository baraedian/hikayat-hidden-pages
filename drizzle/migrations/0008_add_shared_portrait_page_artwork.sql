CREATE OR REPLACE FUNCTION public.public_story_editions(_locale text, _id uuid DEFAULT NULL::uuid)
RETURNS SETOF jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
SELECT jsonb_build_object(
  'id', s.id,
  'locale', t.locale,
  'title', t.title,
  'description', t.description,
  'age_group', s.age_group,
  'mode', s.mode,
  'author', s.author,
  'illustrator', s.illustrator,
  'category_id', s.category_id,
  'cover_path', coalesce(nullif(t.cover_path, ''), s.cover_path),
  'cover_alt', t.cover_alt,
  'published', true,
  'is_sample', s.is_sample,
  'audio_path', t.audio_path,
  'video_path', t.video_path,
  'seo_title', t.seo_title,
  'seo_description', t.seo_description,
  'available_languages', (
    SELECT jsonb_agg(e.locale)
    FROM public.story_translations e
    WHERE e.story_id = s.id AND e.status = 'published'
  ),
  'units', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', u->>'id',
      'title', x->>'title',
      'text', x->>'text',
      'text_without_diacritics', coalesce(x->>'text_without_diacritics', ''),
      'image_alt', x->>'image_alt',
      'image_path', coalesce(nullif(x->>'image_path', ''), u->>'image_path'),
      'image_portrait_path', coalesce(u->>'image_portrait_path', '')
    ) ORDER BY ord), '[]')
    FROM jsonb_array_elements(s.units) WITH ORDINALITY shared(u, ord)
    JOIN LATERAL (
      SELECT v AS x FROM jsonb_array_elements(t.units) v WHERE v->>'id' = u->>'id'
    ) translated ON true
  )
)
FROM public.stories s
JOIN public.story_translations t ON t.story_id = s.id
WHERE t.locale = _locale
  AND t.status = 'published'
  AND (_id IS NULL OR s.id = _id)
ORDER BY s.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.published_media_reference(_path text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
SELECT EXISTS(
  SELECT 1
  FROM public.story_translations t
  JOIN public.stories s ON s.id = t.story_id
  WHERE t.status = 'published'
    AND (
      _path = coalesce(nullif(t.cover_path, ''), s.cover_path)
      OR _path = t.audio_path
      OR _path = t.video_path
      OR EXISTS(
        SELECT 1
        FROM jsonb_array_elements(t.units) x
        JOIN LATERAL (
          SELECT y FROM jsonb_array_elements(s.units) y WHERE y->>'id' = x->>'id'
        ) shared ON true
        WHERE _path = coalesce(nullif(x->>'image_path', ''), y->>'image_path')
           OR _path = y->>'image_portrait_path'
      )
    )
) OR EXISTS(
  SELECT 1 FROM public.site_settings st, jsonb_each(st.logos) l WHERE l.value->>'path' = _path
);
$function$;

CREATE OR REPLACE FUNCTION public.validate_translation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  s public.stories;
BEGIN
  SELECT * INTO s FROM public.stories WHERE id = NEW.story_id;
  IF jsonb_typeof(NEW.units) <> 'array' THEN
    RAISE EXCEPTION 'Invalid pages';
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(NEW.units) x
    WHERE NOT EXISTS(
      SELECT 1 FROM jsonb_array_elements(s.units) y WHERE y->>'id' = x->>'id'
    )
  ) OR (SELECT count(*) FROM jsonb_array_elements(NEW.units)) <> (
    SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(NEW.units) x
  ) THEN
    RAISE EXCEPTION 'Invalid page identifiers';
  END IF;
  IF NEW.status = 'published' THEN
    IF trim(NEW.title) = '' THEN
      RAISE EXCEPTION 'Published translation title is required';
    END IF;
    IF NOT (
      coalesce(NEW.audio_path, '') <> ''
      OR coalesce(NEW.video_path, '') <> ''
      OR coalesce(nullif(NEW.cover_path, ''), s.cover_path, '') <> ''
      OR EXISTS(
        SELECT 1
        FROM jsonb_array_elements(NEW.units) x
        LEFT JOIN LATERAL (
          SELECT value AS shared_unit FROM jsonb_array_elements(s.units)
          WHERE value->>'id' = x->>'id'
        ) shared ON true
        WHERE coalesce(trim(x->>'text'), '') <> ''
          OR coalesce(trim(x->>'text_without_diacritics'), '') <> ''
          OR coalesce(nullif(x->>'image_path', ''), shared.shared_unit->>'image_path', '') <> ''
          OR coalesce(shared.shared_unit->>'image_portrait_path', '') <> ''
      )
    ) THEN
      RAISE EXCEPTION 'Published translation needs at least one content item';
    END IF;
  END IF;
  RETURN NEW;
END
$function$;