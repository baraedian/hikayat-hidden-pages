import type { Tr } from "@/lib/adventure-map";
import type { Locale } from "@/lib/i18n";

export const clockCopy = {
  game: {
    ar: "ساعة الجد السحرية",
    fr: "L’horloge magique de grand-père",
    en: "Grandpa’s Magic Clock",
  },
  intro: {
    ar: "أدِر عقرب ساعة الجد نحو زمن، ثم اضغط «سافر!» ليحملك الضباب السحري إلى هناك.",
    fr: "Tourne l’aiguille de l’horloge de grand-père vers une époque, puis appuie sur « Voyager ! » : la brume magique t’y emmène.",
    en: "Turn the hand of Grandpa’s clock to a time, then press “Travel!” and the magic fog will carry you there.",
  },
  chooseHero: { ar: "اختر المغامرة", fr: "Choisis une aventure", en: "Choose an adventure" },
  heroHintClock: {
    ar: "اختر المغامرة، ثم أدر عقرب الساعة",
    fr: "Choisis une aventure, puis tourne l’aiguille de l’horloge",
    en: "Choose an adventure, then turn the clock hand",
  },
  heroHintMap: {
    ar: "اختر المغامرة لاستكشاف محطاتها على الخريطة",
    fr: "Choisis une aventure pour explorer ses étapes sur la carte",
    en: "Choose an adventure to explore its stops on the map",
  },
  clockView: { ar: "الساعة", fr: "L’horloge", en: "Clock" },
  mapView: { ar: "الخريطة", fr: "La carte", en: "Map" },
  albumTabs: { ar: "أبطال الألبوم", fr: "Héros de l’album", en: "Album heroes" },
  viewSwitch: { ar: "طريقة العرض", fr: "Affichage", en: "View" },
  hand: {
    ar: "عقرب ساعة الجد: استعمل الأسهم لاختيار زمن",
    fr: "Aiguille de l’horloge : utilise les flèches pour choisir une époque",
    en: "Grandpa’s clock hand: use the arrow keys to choose a time",
  },
  dragHint: {
    ar: "اسحب العقرب أو اضغط على رقم",
    fr: "Fais glisser l’aiguille ou touche une date",
    en: "Drag the hand or tap a date",
  },
  travel: { ar: "سافر!", fr: "Voyager !", en: "Travel!" },
  travelling: {
    ar: "الضباب السحري يحملك عبر الزمن…",
    fr: "La brume magique t’emporte à travers le temps…",
    en: "The magic fog carries you through time…",
  },
  present: { ar: "الحاضر", fr: "Le présent", en: "The present" },
  soon: { ar: "قريباً", fr: "Bientôt", en: "Coming soon" },
  soonNote: {
    ar: "هذه الرحلة ما زالت مقفلة… قريباً!",
    fr: "Ce voyage est encore fermé… bientôt !",
    en: "This journey is still locked… coming soon!",
  },
  noStops: {
    ar: "لم تُضف محطات الرحلة بعد.",
    fr: "Les étapes du voyage arrivent bientôt.",
    en: "The journey stops are coming soon.",
  },
  back: { ar: "العودة إلى الساعة", fr: "Retour à l’horloge", en: "Back to the clock" },
  read: { ar: "اقرأ القصة", fr: "Lire l’histoire", en: "Read the story" },
  findSecrets: { ar: "اعثر على الأسرار", fr: "Trouve les secrets", en: "Find the secrets" },
  searchHint: {
    ar: "ابحث عن اللمعات الصغيرة المخبأة في الصورة، واضغط على الأبطال ليتحدثوا.",
    fr: "Cherche les petites étincelles cachées dans l’image et touche les héros pour qu’ils parlent.",
    en: "Look for the tiny hidden sparkles in the picture, and tap the heroes to hear them talk.",
  },
  secret: { ar: "سر مخبأ", fr: "Secret caché", en: "Hidden secret" },
  foundSecret: { ar: "وجدت سراً!", fr: "Secret trouvé !", en: "Secret found!" },
  hero: { ar: "بطل يتحدث", fr: "Héros qui parle", en: "Talking hero" },
  next: { ar: "التالي", fr: "Suivant", en: "Next" },
  close: { ar: "إغلاق", fr: "Fermer", en: "Close" },
  mission: { ar: "المهمة", fr: "La mission", en: "The Mission" },
  missionLocked: {
    ar: "اعثر على كل الأسرار لتفتح المهمة!",
    fr: "Trouve tous les secrets pour débloquer la mission !",
    en: "Find all the secrets to unlock the mission!",
  },
  missionOpen: {
    ar: "رائع! وجدت كل الأسرار. المهمة مفتوحة!",
    fr: "Bravo ! Tous les secrets sont trouvés. La mission est ouverte !",
    en: "Amazing! You found every secret. The mission is open!",
  },
  wrong: {
    ar: "فكرة جيدة! لكنها ليست الإجابة. حاول مرة أخرى، أنت قريب!",
    fr: "Bonne idée ! Mais ce n’est pas la réponse. Essaie encore, tu y es presque !",
    en: "Good thinking! But that’s not it. Try again, you’re close!",
  },
  right: {
    ar: "أحسنت! ربحت بطاقة بطل جديدة!",
    fr: "Bravo ! Tu as gagné une nouvelle carte de héros !",
    en: "Well done! You won a new hero card!",
  },
  missionDone: {
    ar: "أنجزت هذه المهمة. بطاقتك في ألبومك!",
    fr: "Mission accomplie. Ta carte est dans ton album !",
    en: "Mission complete. Your card is in your album!",
  },
  album: { ar: "بطاقات أبطالي", fr: "Mes cartes de héros", en: "My Hero Cards" },
  cards: { ar: "بطاقات", fr: "cartes", en: "cards" },
  missing: {
    ar: "أنجز مهمة هذا الزمن لتربح البطاقة",
    fr: "Réussis la mission de cette époque pour gagner la carte",
    en: "Complete this time’s mission to win the card",
  },
  discovered: { ar: "أسرار اكتشفتها", fr: "Secrets découverts", en: "Secrets discovered" },
  noFacts: {
    ar: "عُد إلى المشهد لتكتشف أسراره!",
    fr: "Retourne dans la scène pour découvrir ses secrets !",
    en: "Go back to the scene to discover its secrets!",
  },
  print: { ar: "اطبع بطاقتي", fr: "Imprimer ma carte", en: "Print my card" },
  printAll: { ar: "اطبع كل بطاقاتي", fr: "Imprimer toutes mes cartes", en: "Print all my cards" },
  earned: { ar: "رُبحت في", fr: "Gagnée le", en: "Won on" },
  sceneSoon: {
    ar: "رسم هذا الزمن قادم قريباً",
    fr: "L’illustration de cette époque arrive bientôt",
    en: "The picture of this time is coming soon",
  },
  sound: { ar: "الصوت", fr: "Son", en: "Sound" },
} satisfies Record<string, Tr>;

export function yearLabel(year: number | null, locale: Locale): string {
  return year === null ? clockCopy.present[locale] : String(year);
}

export function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(
    locale === "ar" ? "ar-MA" : locale === "fr" ? "fr-FR" : "en-GB",
    { day: "numeric", month: "long", year: "numeric" },
  );
}
