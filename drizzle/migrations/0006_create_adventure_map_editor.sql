CREATE TABLE public.map_settings (
  id text PRIMARY KEY DEFAULT 'map',
  map_image_url text NOT NULL DEFAULT '',
  show_travel_path boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.map_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.map_settings TO authenticated;
GRANT ALL ON public.map_settings TO service_role;
ALTER TABLE public.map_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY map_settings_public_read ON public.map_settings FOR SELECT TO anon, authenticated USING (id = 'map');
CREATE POLICY map_settings_admin_insert ON public.map_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_settings_admin_update ON public.map_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_settings_admin_delete ON public.map_settings FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.map_locations (
  id text PRIMARY KEY,
  order_index integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'coming_soon')),
  x_percent numeric NOT NULL CHECK (x_percent >= 0 AND x_percent <= 100),
  y_percent numeric NOT NULL CHECK (y_percent >= 0 AND y_percent <= 100),
  title_ar text NOT NULL DEFAULT '', title_fr text NOT NULL DEFAULT '', title_en text NOT NULL DEFAULT '',
  subtitle_ar text NOT NULL DEFAULT '', subtitle_fr text NOT NULL DEFAULT '', subtitle_en text NOT NULL DEFAULT '',
  stamp_name_ar text NOT NULL DEFAULT '', stamp_name_fr text NOT NULL DEFAULT '', stamp_name_en text NOT NULL DEFAULT '',
  stamp_image_url text NOT NULL DEFAULT '', scene_image_url text NOT NULL DEFAULT '',
  story_id uuid REFERENCES public.stories(id) ON DELETE SET NULL,
  quiz_question_ar text NOT NULL DEFAULT '', quiz_question_fr text NOT NULL DEFAULT '', quiz_question_en text NOT NULL DEFAULT '',
  quiz_options jsonb NOT NULL DEFAULT '[]'::jsonb
);
GRANT SELECT ON public.map_locations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.map_locations TO authenticated;
GRANT ALL ON public.map_locations TO service_role;
ALTER TABLE public.map_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY map_locations_public_read ON public.map_locations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY map_locations_admin_insert ON public.map_locations FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_locations_admin_update ON public.map_locations FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_locations_admin_delete ON public.map_locations FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX map_locations_story_id_idx ON public.map_locations(story_id);

CREATE TABLE public.map_hotspots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id text NOT NULL REFERENCES public.map_locations(id) ON DELETE CASCADE,
  x_percent numeric NOT NULL CHECK (x_percent >= 0 AND x_percent <= 100),
  y_percent numeric NOT NULL CHECK (y_percent >= 0 AND y_percent <= 100),
  kind text NOT NULL DEFAULT 'fact' CHECK (kind IN ('fact', 'character')),
  title_ar text NOT NULL DEFAULT '', title_fr text NOT NULL DEFAULT '', title_en text NOT NULL DEFAULT '',
  fact_ar text NOT NULL DEFAULT '', fact_fr text NOT NULL DEFAULT '', fact_en text NOT NULL DEFAULT '',
  speaker_name_ar text NOT NULL DEFAULT '', speaker_name_fr text NOT NULL DEFAULT '', speaker_name_en text NOT NULL DEFAULT '',
  dialogue_ar text NOT NULL DEFAULT '', dialogue_fr text NOT NULL DEFAULT '', dialogue_en text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.map_hotspots TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.map_hotspots TO authenticated;
GRANT ALL ON public.map_hotspots TO service_role;
ALTER TABLE public.map_hotspots ENABLE ROW LEVEL SECURITY;
CREATE POLICY map_hotspots_public_read ON public.map_hotspots FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY map_hotspots_admin_insert ON public.map_hotspots FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_hotspots_admin_update ON public.map_hotspots FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_hotspots_admin_delete ON public.map_hotspots FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX map_hotspots_location_id_idx ON public.map_hotspots(location_id);

CREATE POLICY map_assets_public_read ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'map-assets');
CREATE POLICY map_assets_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'map-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_assets_admin_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'map-assets' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'map-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY map_assets_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'map-assets' AND public.has_role(auth.uid(), 'admin'));

INSERT INTO public.map_settings (id, map_image_url, show_travel_path) VALUES ('map', '', true);

INSERT INTO public.map_locations (id, order_index, status, x_percent, y_percent, title_ar, title_fr, title_en, subtitle_ar, subtitle_fr, subtitle_en, stamp_name_ar, stamp_name_fr, stamp_name_en, story_id, quiz_question_ar, quiz_question_fr, quiz_question_en, quiz_options) VALUES
('library', 1, 'active', 16, 34, 'مكتبة الجد أزواو', 'La bibliothèque de grand-père Azouaou', 'Grandpa Azouaou’s Library', 'المغرب · الحاضر', 'Maroc · Aujourd’hui', 'Morocco · Present', 'ختم ساعة الزمن', 'Sceau de l’horloge du temps', 'Time Clock Seal', 'a84c1370-d643-4576-984a-b994ff803a50', 'ما الذي جعل ساعة المكتبة القديمة ترسل أبناء العم إلى الماضي؟', 'Qu’est-ce qui a envoyé les cousins dans le passé ?', 'What caused the old library clock to send the cousins back in time?', '[{"id":"a","text_ar":"تحريك عقاربها إلى الخلف","text_fr":"Tourner ses aiguilles à l’envers","text_en":"Turning its hands backward","is_correct":true},{"id":"b","text_ar":"رنين جرسها بقوة","text_fr":"Faire sonner sa cloche","text_en":"Ringing its bell loudly","is_correct":false},{"id":"c","text_ar":"فتح بابها بمفتاح","text_fr":"L’ouvrir avec une clé","text_en":"Opening it with a key","is_correct":false}]'),
('rif', 2, 'active', 22, 25, 'أجدير والريف', 'Ajdir et le Rif', 'Ajdir & The Rif', 'المغرب · 1921', 'Maroc · 1921', 'Morocco · 1921', 'ختم جبال الريف', 'Sceau des montagnes du Rif', 'Rif Mountains Seal', 'a84c1370-d643-4576-984a-b994ff803a50', 'كيف دافع عبد الكريم الخطابي عن الريف أمام جيش أكبر بكثير؟', 'Comment Abdelkrim El Khattabi a-t-il défendu le Rif face à une armée bien plus grande ?', 'How did Abdelkrim El Khattabi defend the Rif against a much larger army?', '[{"id":"a","text_ar":"ببناء سور حول الجبال","text_fr":"En construisant un mur","text_en":"By building a wall around the mountains","is_correct":false},{"id":"b","text_ar":"توحيد صفوف القبائل وتنظيم المقاومة","text_fr":"En unissant les tribus et en organisant la résistance","text_en":"By uniting the Rif tribes and organizing their strategy","is_correct":true},{"id":"c","text_ar":"بالإبحار بعيداً","text_fr":"En partant en bateau","text_en":"By sailing far away","is_correct":false}]'),
('reunion', 3, 'active', 76, 82, 'جزيرة ريونيون', 'L’île de La Réunion', 'Réunion Island', 'المحيط الهندي · 1947', 'Océan Indien · 1947', 'Indian Ocean · 1947', 'ختم ميناء ريونيون', 'Sceau du port de La Réunion', 'Réunion Harbor Seal', 'a84c1370-d643-4576-984a-b994ff803a50', 'كم سنة قضى عبد الكريم الخطابي في المنفى بجزيرة ريونيون؟', 'Combien de temps Abdelkrim El Khattabi a-t-il passé en exil à La Réunion ?', 'How long did Abdelkrim El Khattabi spend in exile on Réunion Island?', '[{"id":"a","text_ar":"سنتان فقط","text_fr":"Seulement 2 ans","text_en":"Only 2 years","is_correct":false},{"id":"b","text_ar":"عشر سنوات","text_fr":"10 ans","text_en":"10 years","is_correct":false},{"id":"c","text_ar":"نحو 21 عاماً","text_fr":"Environ 21 ans","text_en":"About 21 years","is_correct":true}]'),
('egypt', 4, 'active', 56, 36, 'مصر — محطة استكمال المسيرة', 'Égypte — Poursuivre la mission', 'Egypt — Continuing the Mission', 'مصر · 1947', 'Égypte · 1947', 'Egypt · 1947', 'ختم رسالة الحرية', 'Sceau du message de liberté', 'Freedom Message Seal', 'a84c1370-d643-4576-984a-b994ff803a50', 'لماذا اختار الخطابي البقاء في مصر بدل إكمال الرحلة إلى فرنسا؟', 'Pourquoi El Khattabi a-t-il choisi de rester en Égypte au lieu d’aller en France ?', 'Why did El Khattabi choose to stay in Egypt instead of continuing to France?', '[{"id":"a","text_ar":"لمواصلة العمل من أجل تحرر بلاده ونفع الناس","text_fr":"Pour continuer à aider son pays et son peuple vers la liberté","text_en":"To continue helping his country and people toward freedom","is_correct":true},{"id":"b","text_ar":"ليستمتع بالشاطئ","text_fr":"Pour profiter de la plage","text_en":"To enjoy the beach","is_correct":false},{"id":"c","text_ar":"ليشتري جملاً","text_fr":"Pour acheter un chameau","text_en":"To buy a camel","is_correct":false}]'),
('andalusia', 5, 'coming_soon', 20, 14, 'الأندلس', 'Al-Andalus', 'Andalusia', 'قريباً', 'Bientôt', 'Coming soon', '', '', '', NULL, '', '', '', '[]'),
('fes', 6, 'coming_soon', 26, 34, 'فاس', 'Fès', 'Fes', 'قريباً', 'Bientôt', 'Coming soon', '', '', '', NULL, '', '', '', '[]'),
('marrakech', 7, 'coming_soon', 17, 43, 'مراكش', 'Marrakech', 'Marrakech', 'قريباً', 'Bientôt', 'Coming soon', '', '', '', NULL, '', '', '', '[]');

INSERT INTO public.map_hotspots (location_id, x_percent, y_percent, title_ar, title_fr, title_en, fact_ar, fact_fr, fact_en) VALUES
('library', 22, 30, 'الساعة الجدارية المتوقفة', 'L’horloge arrêtée', 'The Stopped Wall Clock', 'تك… تك… عقاربها تدور إلى الخلف! هكذا بدأت الرحلة عبر الزمن.', 'Tic… tac… ses aiguilles tournent à l’envers ! C’est ainsi que le voyage commence.', 'Tick… tock… its hands spin backward! That’s how the journey through time begins.'),
('library', 62, 45, 'كتب التاريخ السميكة', 'Les gros livres d’histoire', 'Thick History Books', 'رفوف الجد مليئة بكتب تحكي قصص أبطال المغرب.', 'Les étagères de grand-père racontent les héros du Maroc.', 'Grandpa’s shelves are full of books about Morocco’s heroes.'),
('library', 80, 78, 'كرة إيدير المخبأة', 'Le ballon caché d’Idir', 'Idir’s Hidden Football', 'خبّأ إيدير كرته هنا… هل وجدتها قبل أن يجدها أبور؟', 'Idir a caché son ballon ici… l’as-tu trouvé avant Abour ?', 'Idir hid his ball here… did you find it before Abour?'),
('rif', 20, 40, 'خريطة جبال الريف', 'La carte des montagnes du Rif', 'Rif Mountains Map', 'جبال الريف عالية ووعرة، وكان أهلها يعرفون كل طرقها.', 'Les montagnes du Rif sont hautes et escarpées ; leurs habitants en connaissaient chaque sentier.', 'The Rif mountains are high and rugged, and the people knew every path.'),
('rif', 52, 62, 'توحيد القبائل', 'L’union des tribus', 'Uniting the Tribes', 'عندما تتّحد القبائل تصبح أقوى معاً.', 'Unies, les tribus devenaient plus fortes ensemble.', 'Together, united tribes became much stronger.'),
('rif', 80, 32, 'معركة أنوال (يوليو 1921)', 'La bataille d’Anoual (juillet 1921)', 'Battle of Anoual (July 1921)', 'في صيف 1921 دافع أهل الريف عن أرضهم في أنوال.', 'À l’été 1921, les Rifains ont défendu leur terre à Anoual.', 'In summer 1921, the people of the Rif defended their land at Anoual.'),
('reunion', 22, 55, 'بيت المنفى قرب البحر المقمر', 'La maison d’exil au bord de la mer', 'Exile Home by the Moonlit Sea', 'عاش الخطابي سنوات طويلة بعيداً عن وطنه، قرب بحر واسع.', 'El Khattabi a vécu de longues années loin de son pays, au bord de l’océan.', 'El Khattabi lived many long years far from home, beside a wide sea.'),
('reunion', 50, 30, 'الرسالة العاجلة من مصر', 'La lettre urgente d’Égypte', 'The Urgent Letter from Egypt', 'رسالة صغيرة يمكن أن تغيّر الطريق كله!', 'Une petite lettre peut changer tout le chemin !', 'One small letter can change the whole journey!'),
('reunion', 78, 62, 'الباخرة المغادرة من الميناء', 'Le paquebot quittant le port', 'The Departing Steamship', 'بووو! الباخرة تُطلق صفارتها وتستعد للرحيل.', 'Pouuu ! Le paquebot siffle et se prépare à partir.', 'Toot! The steamship blows its whistle, ready to leave.'),
('egypt', 24, 35, 'رسالة دعم السلطان محمد بن يوسف', 'Le message de soutien du sultan Mohammed ben Youssef', 'Sultan Mohammed ben Youssef’s Support Message', 'كلمات الدعم تمنح القلب شجاعة كبيرة.', 'Des mots de soutien donnent beaucoup de courage.', 'Words of support give the heart great courage.'),
('egypt', 55, 65, 'رحلة نحو الحرية', 'Le voyage vers la liberté', 'The Voyage to Freedom', 'توقفت الرحلة في مصر بدل أن تكمل إلى فرنسا.', 'Le voyage s’est arrêté en Égypte au lieu de continuer vers la France.', 'The voyage stopped in Egypt instead of continuing to France.'),
('egypt', 80, 30, 'مواصلة العمل من أجل التحرر', 'Continuer le travail pour la liberté', 'Continuing the Work for Liberation', 'من القاهرة واصل الخطابي العمل من أجل حرية بلاده.', 'Depuis Le Caire, El Khattabi a continué d’œuvrer pour la liberté de son pays.', 'From Cairo, El Khattabi kept working for his country’s freedom.');

INSERT INTO public.map_hotspots (location_id, x_percent, y_percent, kind, title_ar, title_fr, title_en, speaker_name_ar, speaker_name_fr, speaker_name_en, dialogue_ar, dialogue_fr, dialogue_en) VALUES
('library', 42, 72, 'character', 'الجد أزواو', 'Grand-père Azouaou', 'Grandpa Azouaou', 'الجد أزواو', 'Grand-père Azouaou', 'Grandpa Azouaou', 'كل مغامرة تبدأ بسؤال صغير.', 'Chaque aventure commence par une petite question.', 'Every adventure begins with a little question.'),
('rif', 38, 28, 'character', 'إيدير', 'Idir', 'Idir', 'إيدير', 'Idir', 'Idir', 'هذه الجبال مليئة بالحكايات!', 'Ces montagnes sont pleines d’histoires !', 'These mountains are full of stories!'),
('reunion', 62, 78, 'character', 'إيدير', 'Idir', 'Idir', 'إيدير', 'Idir', 'Idir', 'حتى بعيداً عن البيت، يمكن للأمل أن يسافر معنا.', 'Même loin de chez nous, l’espoir voyage avec nous.', 'Even far from home, hope can travel with us.'),
('egypt', 68, 52, 'character', 'الجد أزواو', 'Grand-père Azouaou', 'Grandpa Azouaou', 'الجد أزواو', 'Grand-père Azouaou', 'Grandpa Azouaou', 'هيا نواصل الطريق بشجاعة وقلب مفتوح.', 'Continuons avec courage et le cœur ouvert.', 'Let’s keep going with courage and an open heart.');