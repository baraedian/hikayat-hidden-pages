ALTER TABLE public.stories DROP CONSTRAINT IF EXISTS stories_check;

CREATE OR REPLACE FUNCTION public.validate_story() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  NEW.updated_at = now();
  IF NEW.published AND trim(NEW.title) = '' THEN
    RAISE EXCEPTION 'Published story title is required';
  END IF;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.validate_translation() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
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
      )
    ) THEN
      RAISE EXCEPTION 'Published translation needs at least one content item';
    END IF;
  END IF;
  RETURN NEW;
END
$function$;