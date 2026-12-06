import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileArchive,
  FolderOpen,
  GripVertical,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useLanguage, direction, languageNames, type Locale } from "@/lib/i18n";
import { saveStory } from "@/lib/stories.functions";
import { getAdventureMap, saveMapLocation } from "@/lib/map.functions";
import {
  readImportMemory,
  writeImportMemory,
  type ImportWarning,
  type PlannedStory,
} from "@/lib/story-import";
import {
  buildExampleZip,
  mimeOf,
  planPackage,
  readDrop,
  readFileList,
  type PackageEntry,
  type PackagePlan,
} from "@/lib/story-package";
import { importStory, type ImportProgress, type ImportResult } from "@/lib/story-import-run";

type Tr = Record<Locale, string>;
const copy = {
  title: { ar: "استيراد القصص", fr: "Importer des histoires", en: "Import stories" },
  intro: {
    ar: "ارفع ملف zip واحداً (أو عدة ملفات) فيه مجلد لكل قصة، أو اسحب المجلدات هنا. تُنشأ كل القصص كمسودات، ولا يُنشر شيء تلقائياً.",
    fr: "Dépose un .zip (ou plusieurs) contenant un dossier par histoire, ou glisse les dossiers ici. Tout est créé en brouillon, rien n’est publié automatiquement.",
    en: "Upload one .zip (or several) with one folder per story, or drag the folders here. Everything is created as a draft; nothing is published automatically.",
  },
  drop: {
    ar: "اسحب ملفات zip أو مجلدات القصص هنا",
    fr: "Glisse ici les .zip ou les dossiers d’histoires",
    en: "Drop .zip files or story folders here",
  },
  chooseZip: { ar: "اختيار ملف zip", fr: "Choisir un .zip", en: "Choose .zip" },
  chooseFolder: { ar: "اختيار مجلد", fr: "Choisir un dossier", en: "Choose folder" },
  example: { ar: "تنزيل مثال zip", fr: "Télécharger un exemple", en: "Download example zip" },
  layout: {
    ar: "طريقة تجهيز الملفات",
    fr: "Préparer les fichiers",
    en: "How to prepare the files",
  },
  reading: { ar: "جارٍ قراءة الملفات…", fr: "Lecture des fichiers…", en: "Reading files…" },
  noStories: {
    ar: "لم يُعثر على أي مجلد فيه story-ar.txt.",
    fr: "Aucun dossier contenant story-ar.txt n’a été trouvé.",
    en: "No folder containing story-ar.txt was found.",
  },
  readError: {
    ar: "تعذّرت قراءة الملف. تأكد أنه ملف zip سليم.",
    fr: "Impossible de lire le fichier. Vérifie que c’est un .zip valide.",
    en: "Could not read the file. Make sure it is a valid .zip.",
  },
  pages: { ar: "صفحات", fr: "pages", en: "pages" },
  importN: {
    ar: "استيراد {n} قصة كمسودة",
    fr: "Importer {n} histoire(s) en brouillon",
    en: "Import {n} stor(ies) as drafts",
  },
  close: { ar: "إغلاق", fr: "Fermer", en: "Close" },
  again: { ar: "اختيار ملفات أخرى", fr: "Choisir d’autres fichiers", en: "Choose other files" },
  stray: {
    ar: "ملفات خارج مجلدات القصص (لن تُستورد)",
    fr: "Fichiers hors des dossiers d’histoires (ignorés)",
    en: "Files outside story folders (ignored)",
  },
  importedBefore: {
    ar: "استُوردت من قبل: إعادة الاستيراد تحدّث نفس المسودة.",
    fr: "Déjà importée : réimporter met à jour le même brouillon.",
    en: "Imported before: importing again updates the same draft.",
  },
  resume: {
    ar: "استيراد سابق لم يكتمل: سيُستأنف من حيث توقف.",
    fr: "Import précédent inachevé : il reprendra là où il s’est arrêté.",
    en: "An earlier import did not finish: it will resume where it stopped.",
  },
  landscape: { ar: "أفقية (هاتف)", fr: "Paysage (téléphone)", en: "Landscape (phone)" },
  portrait: { ar: "عمودية (حاسوب)", fr: "Portrait (ordinateur)", en: "Portrait (desktop)" },
  none: { ar: "— بلا صورة —", fr: "— aucune image —", en: "— no picture —" },
  page: { ar: "صفحة", fr: "Page", en: "Page" },
  appendix: { ar: "ملحق", fr: "Annexe", en: "Appendix" },
  noTitle: { ar: "(بلا عنوان)", fr: "(sans titre)", en: "(no title)" },
  cover: { ar: "الغلاف", fr: "Couverture", en: "Cover" },
  mapPlace: {
    ar: "سيُضاف مكان «قريباً» على الخريطة: {place} · {year} (البطل: {hero})",
    fr: "Un lieu « bientôt » sera ajouté à la carte : {place} · {year} (héros : {hero})",
    en: "A “coming soon” place will be added to the map: {place} · {year} (hero: {hero})",
  },
  uploading: {
    ar: "رفع الصور {done}/{total}",
    fr: "Envoi des images {done}/{total}",
    en: "Uploading pictures {done}/{total}",
  },
  saving: { ar: "حفظ المسودة…", fr: "Enregistrement du brouillon…", en: "Saving the draft…" },
  mapping: {
    ar: "إضافة المكان إلى الخريطة…",
    fr: "Ajout du lieu sur la carte…",
    en: "Adding the map place…",
  },
  done: { ar: "تم الاستيراد كمسودة", fr: "Importée en brouillon", en: "Imported as a draft" },
  placeCreated: {
    ar: "أُضيف مكان على الخريطة (اسحب الدبوس لاحقاً).",
    fr: "Lieu ajouté sur la carte (déplace l’épingle plus tard).",
    en: "Map place added (drag its pin later).",
  },
  placeSkipped: {
    ar: "يوجد مكان بنفس الاسم على الخريطة؛ لم يُغيَّر.",
    fr: "Un lieu du même nom existe déjà ; il n’a pas été modifié.",
    en: "A place with the same name already exists; it was left unchanged.",
  },
  edit: { ar: "تحرير المسودة", fr: "Modifier le brouillon", en: "Edit draft" },
  failed: {
    ar: "توقف الاستيراد: {error}. اضغط «استيراد» مرة أخرى للاستئناف.",
    fr: "Import interrompu : {error}. Clique de nouveau sur Importer pour reprendre.",
    en: "Import stopped: {error}. Press Import again to resume.",
  },
  closeHint: {
    ar: "إذا أُغلقت الصفحة أثناء الاستيراد، أعد اختيار نفس الملفات واضغط «استيراد»: ما رُفع لن يُرفع مرة ثانية.",
    fr: "Si l’onglet se ferme pendant l’import, choisis à nouveau les mêmes fichiers et clique sur Importer : ce qui est déjà envoyé n’est pas renvoyé.",
    en: "If the tab closes during the import, choose the same files again and press Import: finished uploads are not repeated.",
  },
  moveUp: { ar: "تحريك للأعلى", fr: "Monter", en: "Move up" },
  moveDown: { ar: "تحريك للأسفل", fr: "Descendre", en: "Move down" },
  include: { ar: "استيراد هذه القصة", fr: "Importer cette histoire", en: "Import this story" },
} satisfies Record<string, Tr>;

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

function pageName(plan: PlannedStory, key: string, locale: Locale) {
  const page = plan.pages.find((p) => p.key === key);
  if (key === "appendix") return copy.appendix[locale];
  return `${copy.page[locale]} ${page?.label ?? key.replace(/^p/, "")}`;
}
const fileName = (path: string) => path.split("/").pop() ?? path;

function warningText(w: ImportWarning, plan: PlannedStory, locale: Locale): string {
  const L = (ar: string, fr: string, en: string) => ({ ar, fr, en })[locale];
  switch (w.code) {
    case "no-arabic":
      return L(
        "لا يوجد story-ar.txt: لا يمكن استيراد هذه القصة.",
        "story-ar.txt manque : impossible d’importer.",
        "story-ar.txt is missing: this story cannot be imported.",
      );
    case "no-pages":
      return L(
        `لا توجد علامات صفحات «01 | …» في نص ${languageNames[w.locale]}.`,
        `Aucun repère « 01 | … » dans le texte ${languageNames[w.locale]}.`,
        `No "01 | …" page markers in the ${languageNames[w.locale]} text.`,
      );
    case "missing-text":
      return L(
        `${pageName(plan, w.page, locale)}: لا يوجد نص عربي.`,
        `${pageName(plan, w.page, locale)} : pas de texte arabe.`,
        `${pageName(plan, w.page, locale)}: no Arabic text.`,
      );
    case "missing-picture":
      return `${pageName(plan, w.page, locale)}: ${L("لا توجد صورة", "pas d’image", "no picture")} ${copy[w.orientation][locale]}.`;
    case "language-gap":
      return L(
        `${pageName(plan, w.page, locale)} غير موجودة في نص ${languageNames[w.locale]}.`,
        `${pageName(plan, w.page, locale)} absente du texte ${languageNames[w.locale]}.`,
        `${pageName(plan, w.page, locale)} is missing from the ${languageNames[w.locale]} text.`,
      );
    case "duplicate-file":
      return L(
        `ملف مكرر «${fileName(w.file)}»؛ اختير «${fileName(w.kept)}».`,
        `Fichier en double « ${fileName(w.file)} » ; « ${fileName(w.kept)} » est utilisé.`,
        `Duplicate file "${fileName(w.file)}"; using "${fileName(w.kept)}".`,
      );
    case "duplicate-page":
      return L(
        `رقم الصفحة ${w.page} مكرر في نص ${languageNames[w.locale]} (أُخذت الأولى).`,
        `La page ${w.page} apparaît deux fois en ${languageNames[w.locale]} (la première est gardée).`,
        `Page ${w.page} appears twice in the ${languageNames[w.locale]} text (the first is kept).`,
      );
    case "unmatched-file":
      return L(
        `ملف لم يُطابَق مع أي صفحة: «${fileName(w.file)}».`,
        `Fichier non associé : « ${fileName(w.file)} ».`,
        `Unmatched file: "${fileName(w.file)}".`,
      );
    case "large-file":
      return L(
        `«${fileName(w.file)}» أكبر من 10 MB وقد يُرفض.`,
        `« ${fileName(w.file)} » dépasse 10 Mo et risque d’être refusé.`,
        `"${fileName(w.file)}" is over 10 MB and may be refused.`,
      );
    case "unknown-size":
      return L(
        `تعذّرت قراءة مقاس «${fileName(w.file)}».`,
        `Taille illisible pour « ${fileName(w.file)} ».`,
        `Could not read the size of "${fileName(w.file)}".`,
      );
  }
}

type StoryState = {
  error?: string;
  progress?: ImportProgress;
  result?: ImportResult;
};

export function StoryImporter({ onClose }: { onClose: () => void }) {
  const { locale } = useLanguage();
  const dir = direction(locale);
  const queryClient = useQueryClient();
  const save = useServerFn(saveStory);
  const saveLocation = useServerFn(saveMapLocation);
  const loadMap = useServerFn(getAdventureMap);
  const [plan, setPlan] = useState<PackagePlan | null>(null);
  const [stories, setStories] = useState<PlannedStory[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, setState] = useState<Record<string, StoryState>>({});
  const [reading, setReading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const zipInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const memory = useMemo(() => (plan ? readImportMemory() : {}), [plan]);

  // Thumbnails: one object URL per picture, released when the package changes.
  const thumbs = useMemo(() => {
    const map = new Map<string, string>();
    if (!plan) return map;
    for (const [path, entry] of plan.entries)
      if (entry.blob.type.startsWith("image/")) map.set(path, URL.createObjectURL(entry.blob));
    return map;
  }, [plan]);
  useEffect(() => () => thumbs.forEach((url) => URL.revokeObjectURL(url)), [thumbs]);

  async function load(read: () => Promise<PackageEntry[]>) {
    setError("");
    setReading(true);
    try {
      const entries = await read();
      const next = await planPackage(entries);
      if (!next.stories.length) {
        setError(copy.noStories[locale]);
        setPlan(null);
        return;
      }
      const saved = readImportMemory();
      setPlan(next);
      setStories(next.stories);
      setState({});
      // Stories imported before start unticked; blocked ones can never be ticked.
      setSelected(
        new Set(next.stories.filter((s) => !s.blocked && !saved[s.key]?.saved).map((s) => s.key)),
      );
    } catch {
      setError(copy.readError[locale]);
    } finally {
      setReading(false);
    }
  }

  function updateStory(key: string, change: (story: PlannedStory) => PlannedStory) {
    setStories((list) => list.map((s) => (s.key === key ? change(s) : s)));
  }
  function movePage(key: string, from: number, to: number) {
    updateStory(key, (story) => {
      if (to < 0 || to >= story.pages.length || from === to) return story;
      const pages = [...story.pages];
      const [page] = pages.splice(from, 1);
      pages.splice(to, 0, page!);
      return { ...story, pages };
    });
  }

  async function runImport() {
    if (!plan) return;
    setRunning(true);
    const files = plan.entries;
    for (const story of stories) {
      if (!selected.has(story.key) || story.blocked || state[story.key]?.result) continue;
      setState((s) => ({
        ...s,
        [story.key]: { progress: { uploaded: 0, total: 0, step: "upload" } },
      }));
      try {
        const result = await importStory(
          story,
          files,
          {
            upload: async (file, path) => {
              const isCover = /^cover/i.test(file.name);
              const { error: uploadError } = await supabase.storage
                .from("story-media")
                .upload(path, file.blob, {
                  contentType: mimeOf(file.name),
                  ...(isCover ? { cacheControl: "0" } : {}),
                });
              if (uploadError) throw uploadError;
            },
            save: async (input) => {
              await save({ data: input });
            },
            locations: async () => (await loadMap()).locations,
            saveLocation: async (location) => {
              await saveLocation({ data: location });
            },
            newId: () => crypto.randomUUID(),
            readMemory: (key) => readImportMemory()[key],
            writeMemory: writeImportMemory,
          },
          (progress) => setState((s) => ({ ...s, [story.key]: { progress } })),
        );
        setState((s) => ({ ...s, [story.key]: { result } }));
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setState((s) => ({ ...s, [story.key]: { error: message } }));
      }
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-stories"] });
    await queryClient.invalidateQueries({ queryKey: ["adventure-map"] });
    setRunning(false);
  }

  async function downloadExample() {
    const blob = await buildExampleZip();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "story-import-example.zip";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const count = stories.filter((s) => selected.has(s.key) && !s.blocked).length;
  const finished =
    stories.length > 0 && stories.every((s) => !selected.has(s.key) || state[s.key]?.result);

  return (
    <section className="story-import" dir={dir} aria-labelledby="story-import-title">
      <div className="story-import-head">
        <div>
          <h2 id="story-import-title">{copy.title[locale]}</h2>
          <p>{copy.intro[locale]}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={copy.close[locale]}
          disabled={running}
        >
          <X />
        </Button>
      </div>

      {!plan && (
        <>
          <div
            className="story-import-drop"
            data-over={dragOver}
            onDragOver={(e: DragEvent) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              setDragOver(false);
              const transfer = e.dataTransfer;
              void load(() => readDrop(transfer));
            }}
          >
            {reading ? <Loader2 className="animate-spin" /> : <FileArchive />}
            <strong>{reading ? copy.reading[locale] : copy.drop[locale]}</strong>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={reading}
                onClick={() => zipInput.current?.click()}
              >
                <Upload />
                {copy.chooseZip[locale]}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={reading}
                onClick={() => folderInput.current?.click()}
              >
                <FolderOpen />
                {copy.chooseFolder[locale]}
              </Button>
            </div>
            <input
              ref={zipInput}
              type="file"
              accept=".zip,application/zip"
              multiple
              hidden
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void load(() => readFileList(files));
              }}
            />
            <input
              ref={(input) => {
                folderInput.current = input;
                input?.setAttribute("webkitdirectory", "");
              }}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void load(() => readFileList(files));
              }}
            />
          </div>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          <details className="story-import-help" open>
            <summary>{copy.layout[locale]}</summary>
            <pre dir="ltr">{`stories.zip
├── idir-martil/
│   ├── story-ar.txt      ← required (Arabic, with diacritics)
│   ├── story-fr.txt      ← optional
│   ├── story-en.txt      ← optional
│   ├── cover-ar.jpg      ← optional: cover-ar / cover-fr / cover-en
│   ├── P01 16x9.jpg      ← page 1, landscape = phone
│   ├── P01 3x4.jpg       ← page 1, portrait = desktop
│   ├── P02_16x9_fog.jpg
│   └── 03.png
└── tifa-fes/
    └── …

story-ar.txt
  (optional header)  title: … / description: … / age: 9-11
                     hero: … / place: … / year: … / author: … / illustrator: …
  Story title        ← first line when there is no "title:"
  01 | Page title
  page text…
  ────────────       ← ignored
  02 | Next page
  …
  ملحق: …            ← (or Annexe / Appendix) becomes the last page`}</pre>
            <ul>
              <li>
                {locale === "ar"
                  ? "رقم الصفحة من بداية اسم الصورة، والاتجاه من مقاسها الحقيقي. عند وجود صورتين لنفس الصفحة يُفضَّل الاسم الذي فيه fog، وإلا الأحدث."
                  : locale === "fr"
                    ? "Le numéro de page vient du début du nom de l’image, l’orientation de sa taille réelle. Deux images pour la même page : celle avec « fog » dans le nom, sinon la plus récente."
                    : 'The page number comes from the start of the picture\'s name, the orientation from its real size. Two pictures for the same page: the one with "fog" in its name wins, else the newest.'}
              </li>
              <li>
                {locale === "ar"
                  ? "إذا احتوى رأس النص العربي على hero و place و year يُضاف مكان «قريباً» في وسط الخريطة مرتبط بالقصة."
                  : locale === "fr"
                    ? "Avec hero, place et year dans l’en-tête arabe, un lieu « bientôt » est ajouté au centre de la carte, lié à l’histoire."
                    : "With hero, place and year in the Arabic header, a “coming soon” place linked to the story is added to the middle of the map."}
              </li>
            </ul>
            <Button type="button" variant="outline" onClick={downloadExample}>
              <Download />
              {copy.example[locale]}
            </Button>
          </details>
        </>
      )}

      {plan && (
        <>
          {plan.stray.length > 0 && (
            <p className="notice">
              {copy.stray[locale]}: {plan.stray.map(fileName).join("، ")}
            </p>
          )}
          <div className="story-import-list">
            {stories.map((story) => {
              const status = state[story.key];
              const remembered = memory[story.key];
              const ar = story.headers.ar;
              return (
                <article
                  key={story.key}
                  className="story-import-card"
                  data-off={!selected.has(story.key) || story.blocked}
                >
                  <header>
                    <label className="story-import-tick">
                      <input
                        type="checkbox"
                        checked={selected.has(story.key) && !story.blocked}
                        disabled={story.blocked || running}
                        aria-label={copy.include[locale]}
                        onChange={(e) =>
                          setSelected((set) => {
                            const next = new Set(set);
                            if (e.target.checked) next.add(story.key);
                            else next.delete(story.key);
                            return next;
                          })
                        }
                      />
                    </label>
                    {story.covers.ar || story.covers.shared ? (
                      <img
                        className="story-import-cover"
                        src={thumbs.get((story.covers.ar ?? story.covers.shared)!)}
                        alt={copy.cover[locale]}
                      />
                    ) : null}
                    <div className="story-import-titles">
                      {story.languages.map((l) => (
                        <p key={l} dir={direction(l)}>
                          <span className="story-import-lang">{languageNames[l]}</span>
                          <strong>{story.titles[l] || copy.noTitle[locale]}</strong>
                        </p>
                      ))}
                      <small dir="ltr">
                        {story.folder} · {story.pages.length} {copy.pages[locale]}
                      </small>
                    </div>
                  </header>
                  {remembered?.saved && !status?.result && (
                    <p className="notice">{copy.importedBefore[locale]}</p>
                  )}
                  {remembered && !remembered.saved && !status && (
                    <p className="notice">{copy.resume[locale]}</p>
                  )}
                  {ar?.hero && ar.place && ar.year && (
                    <p className="story-import-map">
                      {fill(copy.mapPlace[locale], {
                        place: ar.place,
                        year: ar.year,
                        hero: ar.hero,
                      })}
                    </p>
                  )}
                  {story.warnings.length > 0 && (
                    <ul className="story-import-warnings">
                      {story.warnings.map((w, i) => (
                        <li key={i}>
                          <AlertTriangle aria-hidden />
                          {warningText(w, story, locale)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {status?.progress && (
                    <div className="story-import-progress" role="status">
                      <progress
                        max={status.progress.total + 2}
                        value={
                          status.progress.uploaded +
                          (status.progress.step === "upload"
                            ? 0
                            : status.progress.step === "save"
                              ? 1
                              : 2)
                        }
                      />
                      <span>
                        {status.progress.step === "upload"
                          ? fill(copy.uploading[locale], {
                              done: status.progress.uploaded,
                              total: status.progress.total,
                            })
                          : status.progress.step === "save"
                            ? copy.saving[locale]
                            : copy.mapping[locale]}
                      </span>
                    </div>
                  )}
                  {status?.error && (
                    <p role="alert" className="error-message">
                      {fill(copy.failed[locale], { error: status.error })}
                    </p>
                  )}
                  {status?.result && (
                    <div className="story-import-done" role="status">
                      <CheckCircle2 aria-hidden />
                      <span>
                        {copy.done[locale]}
                        {status.result.location === "created" && ` · ${copy.placeCreated[locale]}`}
                        {status.result.location === "skipped" && ` · ${copy.placeSkipped[locale]}`}
                      </span>
                      <Button asChild size="sm" variant="outline">
                        <Link to="/admin/edit/$id" params={{ id: status.result.storyId }}>
                          {copy.edit[locale]}
                        </Link>
                      </Button>
                    </div>
                  )}
                  {!story.blocked && (
                    <ol className="story-import-pages">
                      {story.pages.map((page, index) => (
                        <li
                          key={page.key}
                          draggable={!running}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/x-import-page", String(index));
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragOver={(e) => {
                            if (e.dataTransfer.types.includes("text/x-import-page"))
                              e.preventDefault();
                          }}
                          onDrop={(e) => {
                            const from = Number(e.dataTransfer.getData("text/x-import-page"));
                            if (Number.isFinite(from)) movePage(story.key, from, index);
                          }}
                        >
                          <GripVertical className="story-import-grip" aria-hidden />
                          <span className="story-import-number">{index + 1}</span>
                          <div className="story-import-page-text">
                            <strong dir="rtl">
                              {page.key === "appendix"
                                ? copy.appendix[locale]
                                : `${copy.page[locale]} ${page.label}`}
                              {page.titles.ar ? ` · ${page.titles.ar}` : ""}
                            </strong>
                            <small dir="rtl">{(page.texts.ar ?? "").slice(0, 90)}</small>
                          </div>
                          {(["landscape", "portrait"] as const).map((slot) => (
                            <label key={slot} className="story-import-slot" data-slot={slot}>
                              {page[slot] ? (
                                <img src={thumbs.get(page[slot]!)} alt="" />
                              ) : (
                                <span className="story-import-empty" />
                              )}
                              <select
                                aria-label={`${copy.page[locale]} ${index + 1} · ${copy[slot][locale]}`}
                                value={page[slot] ?? ""}
                                disabled={running}
                                onChange={(e) =>
                                  updateStory(story.key, (s) => ({
                                    ...s,
                                    pages: s.pages.map((p) =>
                                      p.key === page.key
                                        ? { ...p, [slot]: e.target.value || null }
                                        : p,
                                    ),
                                  }))
                                }
                              >
                                <option value="">{copy.none[locale]}</option>
                                {story.pictures.map((picture) => (
                                  <option key={picture.path} value={picture.path}>
                                    {picture.name}
                                  </option>
                                ))}
                              </select>
                              <small>{copy[slot][locale]}</small>
                            </label>
                          ))}
                          <div className="story-import-move">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={running || index === 0}
                              aria-label={copy.moveUp[locale]}
                              onClick={() => movePage(story.key, index, index - 1)}
                            >
                              <ArrowUp />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={running || index === story.pages.length - 1}
                              aria-label={copy.moveDown[locale]}
                              onClick={() => movePage(story.key, index, index + 1)}
                            >
                              <ArrowDown />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">{copy.closeHint[locale]}</p>
          <div className="story-import-actions">
            <Button onClick={runImport} disabled={running || count === 0 || finished}>
              {running ? <Loader2 className="animate-spin" /> : <Upload />}
              {fill(copy.importN[locale], { n: count })}
            </Button>
            <Button
              variant="outline"
              disabled={running}
              onClick={() => {
                setPlan(null);
                setStories([]);
              }}
            >
              {copy.again[locale]}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

export default StoryImporter;
