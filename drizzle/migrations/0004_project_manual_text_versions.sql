CREATE OR REPLACE FUNCTION public.public_story_editions(_locale text, _id uuid DEFAULT NULL::uuid)
RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
SELECT jsonb_build_object('id',s.id,'locale',t.locale,'title',t.title,'description',t.description,'age_group',s.age_group,'mode',s.mode,'author',s.author,'illustrator',s.illustrator,'category_id',s.category_id,'cover_path',coalesce(nullif(t.cover_path,''),s.cover_path),'cover_alt',t.cover_alt,'published',true,'is_sample',s.is_sample,'audio_path',t.audio_path,'video_path',t.video_path,'seo_title',t.seo_title,'seo_description',t.seo_description,'available_languages',(SELECT jsonb_agg(e.locale) FROM public.story_translations e WHERE e.story_id=s.id AND e.status='published'),'units',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',u->>'id','title',x->>'title','text',x->>'text','text_without_diacritics',coalesce(x->>'text_without_diacritics',''),'image_alt',x->>'image_alt','image_path',coalesce(nullif(x->>'image_path',''),u->>'image_path')) ORDER BY ord),'[]') FROM jsonb_array_elements(s.units) WITH ORDINALITY shared(u,ord) JOIN LATERAL (SELECT v AS x FROM jsonb_array_elements(t.units) v WHERE v->>'id'=u->>'id') translated ON true))
FROM public.stories s JOIN public.story_translations t ON t.story_id=s.id WHERE t.locale=_locale AND t.status='published' AND (_id IS NULL OR s.id=_id) ORDER BY s.created_at DESC;
$function$;
CREATE OR REPLACE FUNCTION public.validate_story() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN NEW.updated_at = now();
IF NEW.published AND (trim(NEW.title) = '' OR trim(NEW.description) = '' OR jsonb_array_length(NEW.units) = 0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.units) u WHERE coalesce(trim(u->>'text'),'') = '' AND coalesce(trim(u->>'text_without_diacritics'),'') = '') OR (NEW.cover_path <> '' AND trim(NEW.cover_alt) = '') OR (NEW.mode = 'illustrated' AND EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.units) u WHERE coalesce(u->>'image_path','') <> '' AND coalesce(trim(u->>'image_alt'),'') = ''))) THEN RAISE EXCEPTION 'القصة المنشورة تحتاج إلى عنوان ووصف ونص وبديل نصي للرسوم'; END IF; RETURN NEW; END $function$;
CREATE OR REPLACE FUNCTION public.validate_translation() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE s public.stories; u jsonb;
BEGIN
SELECT * INTO s FROM public.stories WHERE id=NEW.story_id;
IF jsonb_typeof(NEW.units)<>'array' THEN RAISE EXCEPTION 'Invalid pages'; END IF;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.units) x WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.units) y WHERE y->>'id'=x->>'id')) OR (SELECT count(*) FROM jsonb_array_elements(NEW.units))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(NEW.units) x) THEN RAISE EXCEPTION 'Invalid page identifiers'; END IF;
IF NEW.status='published' THEN
IF s.is_sample OR trim(NEW.title)='' OR trim(NEW.description)='' OR jsonb_array_length(s.units)=0 OR jsonb_array_length(NEW.units)<>jsonb_array_length(s.units) OR trim(NEW.cover_alt)='' AND coalesce(nullif(NEW.cover_path,''),s.cover_path)<>'' THEN RAISE EXCEPTION 'Incomplete translation'; END IF;
FOR u IN SELECT value FROM jsonb_array_elements(NEW.units) LOOP
IF (coalesce(trim(u->>'text'),'')='' AND coalesce(trim(u->>'text_without_diacritics'),'')='') OR (s.mode='illustrated' AND coalesce(nullif(u->>'image_path',''),(SELECT y->>'image_path' FROM jsonb_array_elements(s.units) y WHERE y->>'id'=u->>'id'),'')<>'' AND coalesce(trim(u->>'image_alt'),'')='') THEN RAISE EXCEPTION 'Incomplete page'; END IF;
END LOOP;
END IF;
RETURN NEW;
END $function$;