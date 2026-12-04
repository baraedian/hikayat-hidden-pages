import type { Locale } from "./i18n";
export type Tr = Record<Locale, string>;
export interface Hotspot { id: string; x: number; y: number; icon: string; title: Tr; fact: Tr }
export interface QuizOption { id: string; icon: string; label: Tr; correct?: true }
export interface MapCity {
  id: string;
  x: number;
  y: number;
  icon: string;
  name: Tr;
  era: Tr;
  scene: { sky: string; ground: string; emoji: string };
  hotspots: Hotspot[];
  question: Tr;
  options: QuizOption[];
  stamp: Tr;
  storyId: string;
}
export interface ComingSoonCity { id: string; x: number; y: number; name: Tr }

const STORY = "a84c1370-d643-4576-984a-b994ff803a50";

/** Add new places here; each city needs exactly one correct option. */
export const cities: MapCity[] = [
  {
    id: "library",
    x: 205, y: 205, icon: "📚",
    name: { ar: "مكتبة الجد أزواو", fr: "La bibliothèque de grand-père Azouaou", en: "Grandpa Azouaou’s Library" },
    era: { ar: "المغرب · الحاضر", fr: "Maroc · Aujourd’hui", en: "Morocco · Present" },
    scene: { sky: "#f4e5d5", ground: "#c9a27a", emoji: "🏛️" },
    hotspots: [
      { id: "clock", x: 22, y: 30, icon: "🕰️",
        title: { ar: "الساعة الجدارية المتوقفة", fr: "L’horloge arrêtée", en: "The Stopped Wall Clock" },
        fact: { ar: "تك… تك… عقاربها تدور إلى الخلف! هكذا بدأت الرحلة عبر الزمن.", fr: "Tic… tac… ses aiguilles tournent à l’envers ! C’est ainsi que le voyage commence.", en: "Tick… tock… its hands spin backward! That’s how the journey through time begins." } },
      { id: "books", x: 62, y: 45, icon: "📖",
        title: { ar: "كتب التاريخ السميكة", fr: "Les gros livres d’histoire", en: "Thick History Books" },
        fact: { ar: "رفوف الجد مليئة بكتب تحكي قصص أبطال المغرب.", fr: "Les étagères de grand-père racontent les héros du Maroc.", en: "Grandpa’s shelves are full of books about Morocco’s heroes." } },
      { id: "ball", x: 80, y: 78, icon: "⚽",
        title: { ar: "كرة إيدير المخبأة", fr: "Le ballon caché d’Idir", en: "Idir’s Hidden Football" },
        fact: { ar: "خبّأ إيدير كرته هنا… هل وجدتها قبل أن يجدها أبور؟", fr: "Idir a caché son ballon ici… l’as-tu trouvé avant Abour ?", en: "Idir hid his ball here… did you find it before Abour?" } },
    ],
    question: { ar: "ما الذي جعل ساعة المكتبة القديمة ترسل أبناء العم إلى الماضي؟", fr: "Qu’est-ce qui a envoyé les cousins dans le passé ?", en: "What caused the old library clock to send the cousins back in time?" },
    options: [
      { id: "a", icon: "⏪", correct: true, label: { ar: "تحريك عقاربها إلى الخلف", fr: "Tourner ses aiguilles à l’envers", en: "Turning its hands backward" } },
      { id: "b", icon: "🔔", label: { ar: "رنين جرسها بقوة", fr: "Faire sonner sa cloche", en: "Ringing its bell loudly" } },
      { id: "c", icon: "🔑", label: { ar: "فتح بابها بمفتاح", fr: "L’ouvrir avec une clé", en: "Opening it with a key" } },
    ],
    stamp: { ar: "ختم ساعة الزمن", fr: "Sceau de l’horloge du temps", en: "Time Clock Seal" },
    storyId: STORY,
  },
  {
    id: "rif",
    x: 255, y: 150, icon: "⛰️",
    name: { ar: "أجدير والريف", fr: "Ajdir et le Rif", en: "Ajdir & The Rif" },
    era: { ar: "المغرب · 1921", fr: "Maroc · 1921", en: "Morocco · 1921" },
    scene: { sky: "#e9d8c4", ground: "#8f6b4a", emoji: "🏔️" },
    hotspots: [
      { id: "mapscroll", x: 20, y: 40, icon: "🗺️",
        title: { ar: "خريطة جبال الريف", fr: "La carte des montagnes du Rif", en: "Rif Mountains Map" },
        fact: { ar: "جبال الريف عالية ووعرة، وكان أهلها يعرفون كل طرقها.", fr: "Les montagnes du Rif sont hautes et escarpées ; leurs habitants en connaissaient chaque sentier.", en: "The Rif mountains are high and rugged, and the people knew every path." } },
      { id: "tribes", x: 52, y: 62, icon: "🤝",
        title: { ar: "توحيد القبائل", fr: "L’union des tribus", en: "Uniting the Tribes" },
        fact: { ar: "عندما تتّحد القبائل تصبح أقوى معاً.", fr: "Unies, les tribus devenaient plus fortes ensemble.", en: "Together, united tribes became much stronger." } },
      { id: "anoual", x: 80, y: 32, icon: "🏳️",
        title: { ar: "معركة أنوال (يوليو 1921)", fr: "La bataille d’Anoual (juillet 1921)", en: "Battle of Anoual (July 1921)" },
        fact: { ar: "في صيف 1921 دافع أهل الريف عن أرضهم في أنوال.", fr: "À l’été 1921, les Rifains ont défendu leur terre à Anoual.", en: "In summer 1921, the people of the Rif defended their land at Anoual." } },
    ],
    question: { ar: "كيف دافع عبد الكريم الخطابي عن الريف أمام جيش أكبر بكثير؟", fr: "Comment Abdelkrim El Khattabi a-t-il défendu le Rif face à une armée bien plus grande ?", en: "How did Abdelkrim El Khattabi defend the Rif against a much larger army?" },
    options: [
      { id: "a", icon: "🏰", label: { ar: "ببناء سور حول الجبال", fr: "En construisant un mur", en: "By building a wall around the mountains" } },
      { id: "b", icon: "🤝", correct: true, label: { ar: "توحيد صفوف القبائل وتنظيم المقاومة", fr: "En unissant les tribus et en organisant la résistance", en: "By uniting the Rif tribes and organizing their strategy" } },
      { id: "c", icon: "⛵", label: { ar: "بالإبحار بعيداً", fr: "En partant en bateau", en: "By sailing far away" } },
    ],
    stamp: { ar: "ختم جبال الريف", fr: "Sceau des montagnes du Rif", en: "Rif Mountains Seal" },
    storyId: STORY,
  },
  {
    id: "reunion",
    x: 840, y: 520, icon: "🏝️",
    name: { ar: "جزيرة ريونيون", fr: "L’île de La Réunion", en: "Réunion Island" },
    era: { ar: "المحيط الهندي · 1947", fr: "Océan Indien · 1947", en: "Indian Ocean · 1947" },
    scene: { sky: "#283a5c", ground: "#2f8f9d", emoji: "🌙" },
    hotspots: [
      { id: "home", x: 22, y: 55, icon: "🏠",
        title: { ar: "بيت المنفى قرب البحر المقمر", fr: "La maison d’exil au bord de la mer", en: "Exile Home by the Moonlit Sea" },
        fact: { ar: "عاش الخطابي سنوات طويلة بعيداً عن وطنه، قرب بحر واسع.", fr: "El Khattabi a vécu de longues années loin de son pays, au bord de l’océan.", en: "El Khattabi lived many long years far from home, beside a wide sea." } },
      { id: "letter", x: 50, y: 30, icon: "✉️",
        title: { ar: "الرسالة العاجلة من مصر", fr: "La lettre urgente d’Égypte", en: "The Urgent Letter from Egypt" },
        fact: { ar: "رسالة صغيرة يمكن أن تغيّر الطريق كله!", fr: "Une petite lettre peut changer tout le chemin !", en: "One small letter can change the whole journey!" } },
      { id: "ship", x: 78, y: 62, icon: "🚢",
        title: { ar: "الباخرة المغادرة من الميناء", fr: "Le paquebot quittant le port", en: "The Departing Steamship" },
        fact: { ar: "بووو! الباخرة تُطلق صفارتها وتستعد للرحيل.", fr: "Pouuu ! Le paquebot siffle et se prépare à partir.", en: "Toot! The steamship blows its whistle, ready to leave." } },
    ],
    question: { ar: "كم سنة قضى عبد الكريم الخطابي في المنفى بجزيرة ريونيون؟", fr: "Combien de temps Abdelkrim El Khattabi a-t-il passé en exil à La Réunion ?", en: "How long did Abdelkrim El Khattabi spend in exile on Réunion Island?" },
    options: [
      { id: "a", icon: "2️⃣", label: { ar: "سنتان فقط", fr: "Seulement 2 ans", en: "Only 2 years" } },
      { id: "b", icon: "🔟", label: { ar: "عشر سنوات", fr: "10 ans", en: "10 years" } },
      { id: "c", icon: "⏳", correct: true, label: { ar: "نحو 21 عاماً", fr: "Environ 21 ans", en: "About 21 years" } },
    ],
    stamp: { ar: "ختم ميناء ريونيون", fr: "Sceau du port de La Réunion", en: "Réunion Harbor Seal" },
    storyId: STORY,
  },
  {
    id: "egypt",
    x: 585, y: 235, icon: "🕌",
    name: { ar: "مصر — محطة استكمال المسيرة", fr: "Égypte — Poursuivre la mission", en: "Egypt — Continuing the Mission" },
    era: { ar: "مصر · 1947", fr: "Égypte · 1947", en: "Egypt · 1947" },
    scene: { sky: "#f7dfb8", ground: "#d8a65e", emoji: "🌅" },
    hotspots: [
      { id: "message", x: 24, y: 35, icon: "📜",
        title: { ar: "رسالة دعم السلطان محمد بن يوسف", fr: "Le message de soutien du sultan Mohammed ben Youssef", en: "Sultan Mohammed ben Youssef’s Support Message" },
        fact: { ar: "كلمات الدعم تمنح القلب شجاعة كبيرة.", fr: "Des mots de soutien donnent beaucoup de courage.", en: "Words of support give the heart great courage." } },
      { id: "voyage", x: 55, y: 65, icon: "⛵",
        title: { ar: "رحلة نحو الحرية", fr: "Le voyage vers la liberté", en: "The Voyage to Freedom" },
        fact: { ar: "توقفت الرحلة في مصر بدل أن تكمل إلى فرنسا.", fr: "Le voyage s’est arrêté en Égypte au lieu de continuer vers la France.", en: "The voyage stopped in Egypt instead of continuing to France." } },
      { id: "work", x: 80, y: 30, icon: "🌟",
        title: { ar: "مواصلة العمل من أجل التحرر", fr: "Continuer le travail pour la liberté", en: "Continuing the Work for Liberation" },
        fact: { ar: "من القاهرة واصل الخطابي العمل من أجل حرية بلاده.", fr: "Depuis Le Caire, El Khattabi a continué d’œuvrer pour la liberté de son pays.", en: "From Cairo, El Khattabi kept working for his country’s freedom." } },
    ],
    question: { ar: "لماذا اختار الخطابي البقاء في مصر بدل إكمال الرحلة إلى فرنسا؟", fr: "Pourquoi El Khattabi a-t-il choisi de rester en Égypte au lieu d’aller en France ?", en: "Why did El Khattabi choose to stay in Egypt instead of continuing to France?" },
    options: [
      { id: "a", icon: "❤️", correct: true, label: { ar: "لمواصلة العمل من أجل تحرر بلاده ونفع الناس", fr: "Pour continuer à aider son pays et son peuple vers la liberté", en: "To continue helping his country and people toward freedom" } },
      { id: "b", icon: "🏖️", label: { ar: "ليستمتع بالشاطئ", fr: "Pour profiter de la plage", en: "To enjoy the beach" } },
      { id: "c", icon: "🐫", label: { ar: "ليشتري جملاً", fr: "Pour acheter un chameau", en: "To buy a camel" } },
    ],
    stamp: { ar: "ختم رسالة الحرية", fr: "Sceau du message de liberté", en: "Freedom Message Seal" },
    storyId: STORY,
  },
];

export const comingSoon: ComingSoonCity[] = [
  { id: "fes", x: 225, y: 185, name: { ar: "فاس", fr: "Fès", en: "Fes" } },
  { id: "marrakech", x: 175, y: 240, name: { ar: "مراكش", fr: "Marrakech", en: "Marrakech" } },
  { id: "andalusia", x: 215, y: 105, name: { ar: "الأندلس", fr: "Al-Andalus", en: "Andalusia" } },
];

export type Rank = "junior" | "keeper" | "master";
export function explorerRank(stamps: number): Rank {
  if (stamps >= 4) return "master";
  if (stamps >= 2) return "keeper";
  return "junior";
}
export const rankNames: Record<Rank, Tr> = {
  junior: { ar: "مستكشف مبتدئ", fr: "Jeune explorateur", en: "Junior Explorer" },
  keeper: { ar: "حارس الذاكرة", fr: "Gardien de la mémoire", en: "Memory Keeper" },
  master: { ar: "مؤرخ مغامر", fr: "Maître historien du temps", en: "Master Time Historian" },
};

export type Passport = Record<string, string>; // cityId -> ISO date stamped
const KEY = "idir:passport:v1";
export function readPassport(): Passport {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: Passport = {};
    for (const [k, v] of Object.entries(raw))
      if (typeof v === "string" && cities.some((c) => c.id === k)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}
export function stampCity(p: Passport, id: string, now = new Date()): Passport {
  if (p[id] || !cities.some((c) => c.id === id)) return p;
  const next = { ...p, [id]: now.toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  return next;
}
