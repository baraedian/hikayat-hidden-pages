DROP POLICY IF EXISTS map_locations_public_read ON public.map_locations;
CREATE POLICY map_locations_public_read ON public.map_locations FOR SELECT TO anon, authenticated USING (status IN ('active', 'coming_soon'));
CREATE POLICY map_locations_admin_read ON public.map_locations FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));