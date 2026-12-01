DROP POLICY IF EXISTS settings_public ON public.site_settings;
CREATE POLICY settings_public ON public.site_settings FOR SELECT TO anon, authenticated USING (id = 'site');