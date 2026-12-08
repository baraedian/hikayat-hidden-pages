import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
export const languages = ["ar", "fr", "en"] as const;
export type Locale = (typeof languages)[number];
export const languageNames = { ar: "العربية", fr: "Français", en: "English" };
export const brands = { ar: "مغامرات إيدير", fr: "Les aventures d’Idir", en: "Idir’s Adventures" };
export const isLocale = (v: string): v is Locale => languages.some((l) => l === v);
export const direction = (l: Locale) => (l === "ar" ? "rtl" : "ltr");
const dictionary: Record<string, [string, string]> = {
  "التنقل في الحكاية": ["Navigation dans l’histoire", "Story navigation"],
  المكتبة: ["Bibliothèque", "Library"],
  "خريطة المغامرات": ["Carte d’aventure", "Adventure Map"],
  القائمة: ["Menu", "Menu"],
  "فتح القائمة": ["Ouvrir le menu", "Open menu"],
  "إدارة المكتبة": ["Administration", "Library administration"],
  "العودة إلى المكتبة": ["Retour à la bibliothèque", "Back to library"],
  "التنقل الرئيسي": ["Navigation principale", "Main navigation"],
  "مغامرات صغيرة، آفاق واسعة": [
    "Petites aventures, grands horizons",
    "Little adventures, big horizons",
  ],
  "حكايات أصلية من المغرب": ["Histoires originales du Maroc", "Original stories from Morocco"],
  "كل حكاية، بداية جديدة": ["Chaque histoire, un nouveau départ", "Every story, a new beginning"],
  "جارٍ تحميل الحكايات…": ["Chargement des histoires…", "Loading stories…"],
  "هذه الحكاية غير متاحة": ["Cette histoire n’est pas disponible", "This story is unavailable"],
  "قد تكون مسودة خاصة أو لم تُنشر بعد.": [
    "Elle est peut-être encore en préparation.",
    "It may still be a private draft.",
  ],
  "من المغرب، إلى خيال صغير": [
    "Du Maroc à l’imagination des enfants",
    "From Morocco to young imaginations",
  ],
  "مقدمة الصفحة الرئيسية": ["Présentation de l’accueil", "Homepage introduction"],
  "عرض شرائح": ["carrousel", "carousel"],
  "مغامرات سحرية عبر الزمن": [
    "Aventures magiques à travers le temps",
    "Magical Time-Travel Adventures",
  ],
  "كل مغامرة تفتح باباً جديداً": [
    "Chaque aventure ouvre une nouvelle porte",
    "Every adventure opens a new door",
  ],
  "انضم إلى إيدير وإيتري وتيفا في مكتبة الجد أزواو، حيث تفتح ساعة سحرية أبواباً لا تُنسى من تاريخ المغرب.":
    [
      "Rejoignez Idir, Itri et Tifa dans la bibliothèque de Grand-père Azwaou, où une horloge magique ouvre des pages inoubliables de l'histoire du Maroc.",
      "Join Idir, Itri, and Tifa in Grandfather Azwaw’s library, where a magical clock unlocks unforgettable chapters of Morocco’s history.",
    ],
  "تصفح المكتبة": ["Parcourir la bibliothèque", "Browse the Library"],
  "رحلة تفاعلية": ["Voyage interactif", "Interactive Journey"],
  "سافر عبر تاريخ المغرب على خريطة المغامرات": [
    "Voyagez à travers l'histoire du Maroc sur la Carte d'Aventure",
    "Travel across Morocco’s history on the Adventure Map",
  ],
  "رافق إيدير وإيتري وتيفا من مدينة إلى أخرى، واجمع الأختام التاريخية، وأكمل المهام التفاعلية في كل محطة.":
    [
      "Suivez Idir, Itri et Tifa de ville en ville, débloquez des tampons historiques et accomplissez des missions interactives.",
      "Follow Idir, Itri, and Tifa from city to city, unlock historical stamps, and complete interactive missions along the way.",
    ],
  "افتح خريطة المغامرات": ["Ouvrir la Carte d'Aventure", "Open Adventure Map"],
  "الشريحة السابقة": ["Diapositive précédente", "Previous slide"],
  "الشريحة التالية": ["Diapositive suivante", "Next slide"],
  "شرائح المقدمة": ["Diapositives de présentation", "Introduction slides"],
  "اذهب إلى الشريحة": ["Aller à la diapositive", "Go to slide"],
  "تعذّر تحميل صورة الخريطة": [
    "Impossible de charger l’image de la carte",
    "Could not load the map image",
  ],
  المغرب: ["Maroc", "Morocco"],
  الريف: ["Rif", "Rif"],
  "لكل مغامرة": ["Chaque aventure", "Every adventure"],
  "بابٌ جديد": ["ouvre une nouvelle porte", "opens a new door"],
  "انضم إلى إيدير وإيتري وتيفا في مغامرات عبر تاريخ المغرب، حيث تبدأ كل رحلة بفتح صفحة جديدة.": [
    "Rejoignez Idir, Itri et Tifa dans des aventures à travers l'histoire du Maroc, où chaque voyage commence au fil des pages.",
    "Join Idir, Itri, and Tifa on time-traveling adventures through Morocco’s history, where every story begins with a turn of the page.",
  ],
  "اكتشف الحكايات": ["Découvrir les histoires", "Explore stories"],
  "تابع القراءة": ["Continuer la lecture", "Continue reading"],
  "مكتبة الحكايات": ["Nos histoires", "Our library"],
  "عوالم قريبة من القلب، تنتظر أن تُكتشف": [
    "Des mondes à découvrir et à aimer",
    "Discover worlds close to your heart",
  ],
  "ابحث عن حكاية": ["Rechercher une histoire", "Search for a story"],
  "ابحث عن حكاية…": ["Rechercher une histoire…", "Search for a story…"],
  "كل الحكايات": ["Toutes les histoires", "All stories"],
  "مكتبة الجد أزواو": ["La bibliothèque du grand-père Azwaw", "Grandfather Azwaw's Library"],
  "لم نجد حكاية بهذا الاسم": ["Aucune histoire trouvée", "No matching stories"],
  "حكاياتنا الأولى في الطريق": [
    "Nos premières histoires arrivent bientôt",
    "Our first stories are on their way",
  ],
  "جرّب عنوانًا آخر أو اختر كل الحكايات.": [
    "Essaie un autre titre ou affiche toutes les histoires.",
    "Try another title or view all stories.",
  ],
  "نُحضّر الحكايات بعناية. ستظهر هنا عندما تصبح جاهزة للقراءة.": [
    "Nous préparons nos histoires avec soin. Elles apparaîtront ici dès qu’elles seront prêtes.",
    "We’re preparing our stories with care. They’ll appear here when they’re ready to read.",
  ],
  "عرض كل الحكايات": ["Afficher toutes les histoires", "View all stories"],
  "٩–١١ سنة": ["9–11 ans", "Ages 9–11"],
  "حكاية بفصول": ["Histoire en chapitres", "Chapter story"],
  "قصة مصوّرة": ["Histoire illustrée", "Illustrated story"],
  "غلاف مؤقت · مسودة تجريبية": [
    "Couverture provisoire · brouillon",
    "Temporary cover · sample draft",
  ],
  "العودة إلى الإدارة": ["Retour à l’administration", "Back to administration"],
  "معاينة خاصة": ["Aperçu privé", "Private preview"],
  منشورة: ["Publiée", "Published"],
  "غير منشورة": ["Non publiée", "Unpublished"],
  "كتابة:": ["Texte :", "Written by:"],
  "رسوم:": ["Illustrations :", "Illustrated by:"],
  "ابدأ القراءة": ["Commencer la lecture", "Start reading"],
  "من الحكاية": ["de l’histoire", "of the story"],
  "فصول الحكاية": ["Chapitres", "Story chapters"],
  "صفحات الحكاية": ["Pages", "Story pages"],
  الصفحة: ["Page", "Page"],
  الفصل: ["Chapitre", "Chapter"],
  من: ["sur", "of"],
  المحتويات: ["Sommaire", "Contents"],
  "تصغير الخط": ["Réduire le texte", "Smaller text"],
  "تكبير الخط": ["Agrandir le texte", "Larger text"],
  "القراءة النهارية": ["Lecture de jour", "Day reading"],
  "القراءة الليلية": ["Lecture de nuit", "Night reading"],
  "إنهاء القراءة الهادئة": ["Quitter la lecture immersive", "Exit quiet reading"],
  "القراءة الهادئة": ["Lecture immersive", "Quiet reading"],
  "موضع القراءة": ["Progression de lecture", "Reading progress"],
  الإدارة: ["Administration", "Administration"],
  "لا توجد صفحات للمعاينة بعد": ["Aucune page à prévisualiser", "No pages to preview yet"],
  العودة: ["Retour", "Back"],
  "تعذّر حفظ موضع القراءة في هذا المتصفح. لن يُستعاد بعد إغلاق الصفحة.": [
    "Ce navigateur ne peut pas enregistrer ta progression.",
    "This browser cannot save your reading position.",
  ],
  السابق: ["Précédent", "Previous"],
  التالي: ["Suivant", "Next"],
  "اكتملت الحكاية": ["Histoire terminée", "Story completed"],
  "إنهاء الحكاية": ["Terminer l’histoire", "Finish story"],
  "محتويات الحكاية": ["Sommaire de l’histoire", "Story contents"],
  صفحة: ["Page", "Page"],
  "نص تجريبي قابل للاستبدال": ["Texte provisoire", "Replaceable sample text"],
  "مساحة الرسم · بانتظار الرسوم المعتمدة": ["Illustration à venir", "Awaiting approved artwork"],
  "استخدام المظهر الفاتح": ["Activer le thème clair", "Use light theme"],
  "استخدام المظهر الداكن": ["Activer le thème sombre", "Use dark theme"],
  "المظهر الفاتح": ["Thème clair", "Light theme"],
  "المظهر الداكن": ["Thème sombre", "Dark theme"],
  "الصفحة غير موجودة": ["Page introuvable", "Page not found"],
  "ربما نُقلت الصفحة، أو لم تُنشر بعد.": [
    "Cette page a peut-être été déplacée ou n’est pas encore publiée.",
    "This page may have moved or is not published yet.",
  ],
  "تعذّر تحميل الصفحة": ["Impossible de charger la page", "Unable to load page"],
  "حاول مرة أخرى": ["Réessayer", "Try again"],
  "حدث خطأ أثناء التحميل. حاول مرة أخرى أو عُد إلى المكتبة. إذا كنت في الإدارة، تأكد من صلاحيات حسابك.":
    [
      "Réessaie ou retourne à la bibliothèque. Pour l’administration, vérifie les autorisations de ton compte.",
      "Try again or return to the library. For administration, check your account permissions.",
    ],
  "هذه الترجمة غير متاحة بعد.": [
    "Cette traduction n’est pas encore disponible.",
    "This translation is not available yet.",
  ],
  "اقرأ بلغة أخرى": ["Lire dans une autre langue", "Read in another language"],
  "بدأنا من الصفحة الأولى لأن الصفحة المقابلة غير متاحة.": [
    "La page correspondante n’est pas disponible. La lecture commence à la première page.",
    "The matching page is unavailable, so this edition opens at the beginning.",
  ],
  "التسجيل الصوتي غير متاح بهذه اللغة.": [
    "Pas d’enregistrement audio dans cette langue.",
    "No audio recording is available in this language.",
  ],
  "التسجيل الصوتي": ["Lecture audio", "Audio recording"],
  الفيديو: ["Vidéo", "Video"],
  المتجر: ["Boutique", "Store"],
  اللغة: ["Langue", "Language"],
  "لغة الإدارة": ["Langue de l’administration", "Administration language"],
  "لغة المحتوى": ["Langue du contenu", "Content language"],
  "غير مترجمة": ["Non traduite", "Not translated"],
  مسودة: ["Brouillon", "Draft"],
  "مسودة خاصة": ["Brouillon privé", "Private draft"],
  "مساحة صانع الحكايات": ["L’atelier des histoires", "Storymaker’s space"],
  "حكاية جديدة": ["Nouvelle histoire", "New story"],
  "استيراد القصص": ["Importer des histoires", "Import stories"],
  خروج: ["Déconnexion", "Sign out"],
  "المسودات والرسوم غير المنشورة خاصة بالإدارة.": [
    "Les brouillons et illustrations non publiés restent privés.",
    "Unpublished drafts and artwork stay private.",
  ],
  "محتوى تجريبي": ["Contenu provisoire", "Sample content"],
  تحرير: ["Modifier", "Edit"],
  معاينة: ["Aperçu", "Preview"],
  "حذف القصة": ["Supprimer l’histoire", "Delete story"],
  "لا توجد حكايات بعد": ["Aucune histoire pour le moment", "No stories yet"],
  "إضافة الحكاية الأولى": ["Ajouter la première histoire", "Add the first story"],
  "حذف الحكاية نهائيًا؟": [
    "Supprimer définitivement cette histoire ?",
    "Permanently delete this story?",
  ],
  "ستُحذف الحكاية وصفحاتها ورسومها. لا يمكن التراجع عن هذا الإجراء.": [
    "L’histoire et ses éditions seront supprimées. Cette action est irréversible.",
    "The story and its editions will be deleted. This cannot be undone.",
  ],
  "حذف نهائي": ["Supprimer définitivement", "Delete permanently"],
  إلغاء: ["Annuler", "Cancel"],
  "تعذّر إنشاء المسودة. حاول مرة أخرى.": [
    "Impossible de créer le brouillon. Réessaie.",
    "Unable to create draft. Try again.",
  ],
  "تعذّر حذف القصة.": ["Impossible de supprimer l’histoire.", "Unable to delete story."],
  "تحرير الحكاية": ["Modifier l’histoire", "Edit story"],
  "تغييرات غير محفوظة": ["Modifications non enregistrées", "Unsaved changes"],
  "حفظ التغييرات": ["Enregistrer", "Save changes"],
  "جارٍ الحفظ…": ["Enregistrement…", "Saving…"],
  "إلغاء النشر": ["Dépublier", "Unpublish"],
  "نشر الحكاية": ["Publier cette édition", "Publish this edition"],
  "عنوان الحكاية": ["Titre de l’histoire", "Story title"],
  "وصف قصير": ["Description courte", "Short description"],
  "الفئة العمرية": ["Tranche d’âge", "Age group"],
  "نوع القراءة": ["Type de lecture", "Reading mode"],
  "الكاتب / الكاتبة": ["Auteur / autrice", "Author"],
  "الرسام / الرسامة": ["Illustrateur / illustratrice", "Illustrator"],
  "محتوى تجريبي، غير جاهز للنشر": [
    "Contenu provisoire, pas prêt à publier",
    "Sample content, not ready to publish",
  ],
  "استبدل النص والرسوم بالمحتوى المعتمد، ثم أزل علامة المحتوى التجريبي لتفعيل النشر.": [
    "Remplace le texte et les images provisoires, puis décoche cette option pour publier.",
    "Replace sample text and artwork, then clear this option to publish.",
  ],
  الفصول: ["Chapitres", "Chapters"],
  الصفحات: ["Pages", "Pages"],
  "إضافة فصل": ["Ajouter un chapitre", "Add chapter"],
  "إضافة صفحة": ["Ajouter une page", "Add page"],
  "تحريك إلى الأعلى": ["Déplacer vers le haut", "Move up"],
  "تحريك إلى الأسفل": ["Déplacer vers le bas", "Move down"],
  حذف: ["Supprimer", "Delete"],
  "حذف هذه الصفحة أو الفصل؟ لا يمكن التراجع عن ذلك بعد الحفظ.": [
    "Supprimer cette page dans toutes les langues ? Cette action sera irréversible après enregistrement.",
    "Delete this page in every language? This cannot be undone after saving.",
  ],
  "عنوان الصفحة": ["Titre de la page", "Page title"],
  النص: ["Texte", "Text"],
  "رسم الصفحة": ["Illustration de la page", "Page illustration"],
  "وصف بديل للرسم": ["Texte alternatif de l’illustration", "Illustration alt text"],
  "إزالة الرسم من الصفحة": ["Retirer l’illustration spécifique", "Remove image override"],
  "غلاف الحكاية": ["Couverture", "Story cover"],
  "وصف بديل للغلاف": ["Texte alternatif de la couverture", "Cover alt text"],
  "إزالة الغلاف": ["Retirer la couverture spécifique", "Remove cover override"],
  "نشر الحكاية في المكتبة؟": ["Publier cette édition ?", "Publish this edition?"],
  "سيصبح النص والرسوم متاحين للزوّار. تأكد من أن المخطوط والرسوم نهائيان، وأن لديك حق نشرهما.": [
    "Cette édition sera publique. Vérifie que le texte et les illustrations sont définitifs et que tu peux les publier.",
    "This edition will become public. Check that the text and artwork are final and you have permission to publish them.",
  ],
  "تأكيد النشر": ["Confirmer la publication", "Confirm publication"],
  "تم حفظ الحكاية ونشرها في المكتبة.": [
    "Édition enregistrée et publiée.",
    "Edition saved and published.",
  ],
  "تم حفظ المسودة الخاصة.": ["Brouillon privé enregistré.", "Private draft saved."],
  "تعذّر الحفظ. تأكد من العنوان واكتمال النص قبل النشر.": [
    "Enregistrement impossible. Vérifie le titre, le texte et les descriptions des images.",
    "Unable to save. Check title, text and image descriptions.",
  ],
  "هناك تغييرات غير محفوظة. هل تريد المغادرة؟": [
    "Des modifications ne sont pas enregistrées. Quitter ?",
    "You have unsaved changes. Leave?",
  ],
  "تم رفع الصورة. احفظ الحكاية لربطها بالمحتوى.": [
    "Fichier ajouté. Enregistre l’histoire pour le conserver.",
    "File uploaded. Save the story to attach it.",
  ],
  "تعذّر رفع الصورة. لم تُغيّر الصورة السابقة.": [
    "Échec du transfert. Le fichier précédent est conservé.",
    "Upload failed. The previous file is unchanged.",
  ],
  "اختر صورة بصيغة PNG أو JPEG أو WebP، لا تتجاوز ١٠ ميغابايت.": [
    "Choisis une image PNG, JPEG ou WebP de 10 Mo maximum.",
    "Choose a PNG, JPEG or WebP image up to 10 MB.",
  ],
  "دخول الإدارة": ["Connexion à l’administration", "Admin sign-in"],
  "استعادة كلمة المرور": ["Réinitialiser le mot de passe", "Reset password"],
  "أهلًا بصانع الحكايات": ["Bienvenue dans l’atelier des histoires", "Welcome, storymaker"],
  "أدخل البريد المرتبط بحساب الإدارة.": [
    "Saisis l’adresse e-mail du compte administrateur.",
    "Enter the email linked to your administrator account.",
  ],
  "دخول خاص لإدارة القصص والرسوم. لا يحتاج القرّاء إلى حساب.": [
    "Accès privé aux histoires et illustrations. Les lecteurs n’ont pas besoin de compte.",
    "Private access for managing stories and artwork. Readers do not need an account.",
  ],
  "البريد الإلكتروني": ["Adresse e-mail", "Email address"],
  "كلمة المرور": ["Mot de passe", "Password"],
  "لحظة من فضلك…": ["Un instant…", "One moment…"],
  "إرسال رابط الاستعادة": ["Envoyer le lien", "Send reset link"],
  "العودة إلى الدخول": ["Retour à la connexion", "Back to sign-in"],
  "نسيت كلمة المرور؟": ["Mot de passe oublié ?", "Forgot password?"],
  "حسابات الإدارة متاحة بالدعوة فقط.": [
    "Comptes administrateurs sur invitation uniquement.",
    "Administrator accounts are invitation-only.",
  ],
  "إذا كان البريد مرتبطًا بحساب، فستصلك رسالة لاستعادة كلمة المرور.": [
    "Si cette adresse correspond à un compte, un lien sera envoyé.",
    "If this email is linked to an account, a reset link will be sent.",
  ],
  "تعذّر إرسال الرسالة. حاول لاحقًا.": [
    "Impossible d’envoyer le message. Réessaie plus tard.",
    "Unable to send message. Try later.",
  ],
  "تعذّر الدخول. تحقّق من البريد وكلمة المرور.": [
    "Connexion impossible. Vérifie l’adresse e-mail et le mot de passe.",
    "Unable to sign in. Check your email and password.",
  ],
  "تعيين كلمة المرور": ["Définir le mot de passe", "Set password"],
  "كلمتا المرور غير متطابقتين.": [
    "Les mots de passe ne correspondent pas.",
    "Passwords do not match.",
  ],
  "تعذّر تغيير كلمة المرور. افتح رابطًا جديدًا وحاول مرة أخرى.": [
    "Impossible de modifier le mot de passe. Ouvre un nouveau lien.",
    "Unable to change password. Open a new link and try again.",
  ],
  "تم حفظ كلمة المرور.": ["Mot de passe enregistré.", "Password saved."],
  "جارٍ التحقق من الرابط…": ["Vérification du lien…", "Checking link…"],
  "الرابط غير صالح أو انتهت صلاحيته. اطلب رابط استعادة جديدًا من صفحة الدخول.": [
    "Lien invalide ou expiré. Demande un nouveau lien depuis la connexion.",
    "This link is invalid or expired. Request a new reset link from sign-in.",
  ],
  "كلمة المرور الجديدة": ["Nouveau mot de passe", "New password"],
  "تأكيد كلمة المرور": ["Confirmer le mot de passe", "Confirm password"],
  "حفظ كلمة المرور": ["Enregistrer le mot de passe", "Save password"],
  "الذهاب إلى الإدارة": ["Accéder à l’administration", "Go to administration"],
  "عنوان البحث": ["Titre pour les moteurs de recherche", "SEO title"],
  "وصف البحث": ["Description pour les moteurs de recherche", "SEO description"],
  الإعدادات: ["Paramètres", "Settings"],
  الشعارات: ["Logos", "Logos"],
  الفئات: ["Catégories", "Categories"],
  "اسم الفئة": ["Nom de catégorie", "Category name"],
  "إضافة فئة": ["Ajouter une catégorie", "Add category"],
  "شرائح الصفحة الرئيسية": ["Diapositives de l’accueil", "Homepage slides"],
  "إضافة شريحة": ["Ajouter une diapositive", "Add slide"],
  "شريحة": ["Diapositive", "Slide"],
  "الصورة": ["Image", "Picture"],
  "العنوان": ["Titre", "Title"],
  "بلا فئة": ["Sans catégorie", "No category"],
  حاسوب: ["Ordinateur", "Desktop"],
  هاتف: ["Mobile", "Mobile"],
  "المحتوى المشترك": ["Contenu partagé", "Shared content"],
  "نشر مستقل لكل لغة": [
    "Publication indépendante par langue",
    "Independent publication per language",
  ],
  "تم حفظ الإعدادات.": ["Paramètres enregistrés.", "Settings saved."],
  "تعذّر حفظ الإعدادات.": ["Impossible d’enregistrer les paramètres.", "Unable to save settings."],
  "لغة محتوى القصة": ["Langue du contenu de l’histoire", "Story content language"],
  "أضف عنوان الحكاية لهذه اللغة قبل النشر.": [
    "Ajoute un titre dans cette langue avant de publier.",
    "Add a story title in this language before publishing.",
  ],
  "أضف نصًا أو صورة أو تسجيلًا صوتيًا أو فيديو واحدًا على الأقل قبل النشر.": [
    "Ajoute au moins un texte, une image, un enregistrement audio ou une vidéo avant de publier.",
    "Add at least one text, image, audio recording or video before publishing.",
  ],
  "تعذّر الحفظ. لم تُحفظ التغييرات؛ حاول مرة أخرى.": [
    "Enregistrement impossible. Les modifications n’ont pas été enregistrées ; réessaie.",
    "Unable to save. Your changes were not saved; try again.",
  ],
};
export function translate(source: string, locale: Locale): string {
  if (locale === "ar") return source;
  return dictionary[source]?.[locale === "fr" ? 0 : 1] ?? source;
}
const Context = createContext<Locale>("ar");
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const part = pathname.split("/")[1] ?? "";
  const [adminLocale, setAdminLocale] = useState<Locale>("ar");
  useEffect(() => {
    const update = () => {
      try {
        const l = localStorage.getItem("idir:admin-language");
        setAdminLocale(l && isLocale(l) ? l : "ar");
      } catch {
        setAdminLocale("ar");
      }
    };
    update();
    window.addEventListener("idir:language", update);
    return () => window.removeEventListener("idir:language", update);
  }, []);
  const locale = isLocale(part) ? part : adminLocale;
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction(locale);
  }, [locale]);
  return <Context.Provider value={locale}>{children}</Context.Provider>;
}
export function useLanguage() {
  const locale = useContext(Context);
  return { locale, dir: direction(locale), t: (source: string) => translate(source, locale) };
}
export function rememberLanguage(locale: Locale, admin = false) {
  try {
    localStorage.setItem(admin ? "idir:admin-language" : "idir:language", locale);
  } catch {
    // Storage can be unavailable (private mode); the language still applies for this visit.
  }
  window.dispatchEvent(new Event("idir:language"));
}

export function PreviewLanguage({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Context.Provider value={locale}>{children}</Context.Provider>;
}
