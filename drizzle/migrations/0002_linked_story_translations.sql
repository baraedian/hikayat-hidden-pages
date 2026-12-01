CREATE TABLE public.story_translations (
 story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
 locale text NOT NULL CHECK (locale IN ('ar','fr','en')),
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('absent','draft','published')),
 title text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '',
 cover_path text NOT NULL DEFAULT '', cover_alt text NOT NULL DEFAULT '',
 audio_path text NOT NULL DEFAULT '', video_path text NOT NULL DEFAULT '',
 seo_title text NOT NULL DEFAULT '', seo_description text NOT NULL DEFAULT '',
 units jsonb NOT NULL DEFAULT '[]', PRIMARY KEY(story_id,locale)
);
GRANT SELECT ON public.story_translations TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.story_translations TO authenticated;
GRANT ALL ON public.story_translations TO service_role;
ALTER TABLE public.story_translations ENABLE ROW LEVEL SECURITY;
CREATE POLICY translation_public ON public.story_translations FOR SELECT TO anon,authenticated USING(status='published');
CREATE POLICY translation_admin ON public.story_translations FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
INSERT INTO public.story_translations(story_id,locale,status,title,description,cover_path,cover_alt,units)
SELECT id,'ar',CASE WHEN published THEN 'published' ELSE 'draft' END,title,description,cover_path,cover_alt,units FROM public.stories;
ALTER TABLE public.stories ADD COLUMN category_id text NOT NULL DEFAULT '';
CREATE TABLE public.site_settings (id text PRIMARY KEY DEFAULT 'site', logos jsonb NOT NULL DEFAULT '{}', categories jsonb NOT NULL DEFAULT '[]');
GRANT SELECT ON public.site_settings TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY settings_public ON public.site_settings FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY settings_admin ON public.site_settings FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
INSERT INTO public.site_settings(id) VALUES('site');
CREATE OR REPLACE FUNCTION public.validate_translation() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s public.stories; u jsonb;
BEGIN
 SELECT * INTO s FROM public.stories WHERE id=NEW.story_id;
 IF jsonb_typeof(NEW.units)<>'array' THEN RAISE EXCEPTION 'Invalid pages'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.units) x WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.units) y WHERE y->>'id'=x->>'id')) OR (SELECT count(*) FROM jsonb_array_elements(NEW.units))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(NEW.units) x) THEN RAISE EXCEPTION 'Invalid page identifiers'; END IF;
 IF NEW.status='published' THEN
 IF s.is_sample OR trim(NEW.title)='' OR trim(NEW.description)='' OR jsonb_array_length(s.units)=0 OR jsonb_array_length(NEW.units)<>jsonb_array_length(s.units) OR trim(NEW.cover_alt)='' AND coalesce(nullif(NEW.cover_path,''),s.cover_path)<>'' THEN RAISE EXCEPTION 'Incomplete translation'; END IF;
 FOR u IN SELECT value FROM jsonb_array_elements(NEW.units) LOOP
 IF coalesce(trim(u->>'text'),'')='' OR (s.mode='illustrated' AND coalesce(nullif(u->>'image_path',''),(SELECT y->>'image_path' FROM jsonb_array_elements(s.units) y WHERE y->>'id'=u->>'id'),'')<>'' AND coalesce(trim(u->>'image_alt'),'')='') THEN RAISE EXCEPTION 'Incomplete page'; END IF;
 END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_translation BEFORE INSERT OR UPDATE ON public.story_translations FOR EACH ROW EXECUTE FUNCTION public.validate_translation();
CREATE OR REPLACE FUNCTION public.public_story_editions(_locale text, _id uuid DEFAULT NULL) RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('id',s.id,'locale',t.locale,'title',t.title,'description',t.description,'age_group',s.age_group,'mode',s.mode,'author',s.author,'illustrator',s.illustrator,'category_id',s.category_id,'cover_path',coalesce(nullif(t.cover_path,''),s.cover_path),'cover_alt',t.cover_alt,'published',true,'is_sample',s.is_sample,'audio_path',t.audio_path,'video_path',t.video_path,'seo_title',t.seo_title,'seo_description',t.seo_description,'available_languages',(SELECT jsonb_agg(e.locale) FROM public.story_translations e WHERE e.story_id=s.id AND e.status='published'),'units',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',u->>'id','title',x->>'title','text',x->>'text','image_alt',x->>'image_alt','image_path',coalesce(nullif(x->>'image_path',''),u->>'image_path')) ORDER BY ord),'[]') FROM jsonb_array_elements(s.units) WITH ORDINALITY shared(u,ord) JOIN LATERAL (SELECT v AS x FROM jsonb_array_elements(t.units) v WHERE v->>'id'=u->>'id') translated ON true))
 FROM public.stories s JOIN public.story_translations t ON t.story_id=s.id WHERE t.locale=_locale AND t.status='published' AND (_id IS NULL OR s.id=_id) ORDER BY s.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.public_story_editions(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_story_editions(text,uuid) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.save_multilingual_story(_story jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE sid uuid:=(_story->>'id')::uuid; e jsonb; ar jsonb;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT value INTO ar FROM jsonb_array_elements(coalesce(_story->'translations','[]')) WHERE value->>'locale'='ar';
 INSERT INTO public.stories(id,title,description,age_group,mode,author,illustrator,cover_path,cover_alt,units,published,is_sample,category_id)
 VALUES(sid,coalesce(nullif(ar->>'title',''),_story->>'title'),coalesce(ar->>'description',_story->>'description',''),'9-11',_story->>'mode',coalesce(_story->>'author',''),coalesce(_story->>'illustrator',''),coalesce(_story->>'cover_path',''),coalesce(ar->>'cover_alt',_story->>'cover_alt',''),_story->'units',coalesce(ar->>'status'='published',(_story->>'published')::boolean,false),(_story->>'is_sample')::boolean,coalesce(_story->>'category_id',''))
 ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,mode=excluded.mode,author=excluded.author,illustrator=excluded.illustrator,cover_path=excluded.cover_path,cover_alt=excluded.cover_alt,units=excluded.units,published=excluded.published,is_sample=excluded.is_sample,category_id=excluded.category_id;
 FOR e IN SELECT value FROM jsonb_array_elements(coalesce(_story->'translations','[]')) LOOP
 INSERT INTO public.story_translations(story_id,locale,status,title,description,cover_path,cover_alt,audio_path,video_path,seo_title,seo_description,units) VALUES(sid,e->>'locale',e->>'status',e->>'title',e->>'description',coalesce(e->>'cover_path',''),coalesce(e->>'cover_alt',''),coalesce(e->>'audio_path',''),coalesce(e->>'video_path',''),coalesce(e->>'seo_title',''),coalesce(e->>'seo_description',''),e->'units') ON CONFLICT(story_id,locale) DO UPDATE SET status=excluded.status,title=excluded.title,description=excluded.description,cover_path=excluded.cover_path,cover_alt=excluded.cover_alt,audio_path=excluded.audio_path,video_path=excluded.video_path,seo_title=excluded.seo_title,seo_description=excluded.seo_description,units=excluded.units;
 END LOOP;
 RETURN sid;
END $$;
REVOKE ALL ON FUNCTION public.save_multilingual_story(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_multilingual_story(jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.published_media_reference(_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.story_translations t JOIN public.stories s ON s.id=t.story_id WHERE t.status='published' AND (_path=coalesce(nullif(t.cover_path,''),s.cover_path) OR _path=t.audio_path OR _path=t.video_path OR EXISTS(SELECT 1 FROM jsonb_array_elements(t.units) x JOIN LATERAL (SELECT y FROM jsonb_array_elements(s.units) y WHERE y->>'id'=x->>'id') shared ON true WHERE _path=coalesce(nullif(x->>'image_path',''),y->>'image_path')))) OR EXISTS(SELECT 1 FROM public.site_settings st, jsonb_each(st.logos) l WHERE l.value->>'path'=_path);
$$;
REVOKE ALL ON FUNCTION public.published_media_reference(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.published_media_reference(text) TO anon,authenticated;
ALTER POLICY published_media ON storage.objects USING(bucket_id='story-media' AND public.published_media_reference(name));