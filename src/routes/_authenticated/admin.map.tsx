import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  MapPin,
  Minus,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header, Footer } from "@/components/library/shell";
import { Button } from "@/components/ui/button";
import { metadata } from "@/lib/library";
import { direction, languageNames, languages, useLanguage, type Locale } from "@/lib/i18n";
import { adminQuery } from "@/lib/story-queries";
import { adventureMapQuery } from "@/lib/map-queries";
import { LARGE_MAP_PX, isLargeMap } from "@/lib/big-map";
import { MapPinBoard } from "@/components/map/map-pin-board";
import {
  deleteMapLocation,
  saveMapLocation,
  saveMapOrder,
  saveMapSettings,
  saveMapCollection,
} from "@/lib/map.functions";
import {
  emptyHotspot,
  emptyLocation,
  type AdventureMapData,
  type MapHotspot,
  type MapLocation,
  type MapSettings,
  collectionSchema,
  type MapCollection,
} from "@/lib/adventure-map";

export const Route = createFileRoute("/_authenticated/admin/map")({
  head: () =>
    metadata(
      "إدارة خريطة المغامرات",
      "رفع رسوم الخريطة وتحرير الأماكن والأسرار والشخصيات والتحديات.",
    ),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adventureMapQuery),
      context.queryClient.ensureQueryData(adminQuery),
    ]);
  },
  component: AdminMap,
});

function AssetUpload({
  label,
  value,
  display,
  folder,
  warnLarge = false,
  onChange,
}: {
  label: string;
  value: string;
  display: string;
  folder: string;
  /** Warn when the picture is wider or taller than LARGE_MAP_PX (slow on phones). */
  warnLarge?: boolean;
  onChange: (path: string, preview: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const large = warnLarge && size !== null && isLargeMap(size);
  async function upload(file?: File) {
    if (!file) return;
    if (warnLarge) {
      try {
        const bitmap = await createImageBitmap(file);
        const picked = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        setSize(picked);
        if (isLargeMap(picked))
          toast.warning(
            `الصورة كبيرة جداً (${picked.width} × ${picked.height}). قد تكون بطيئة على الهواتف؛ يُفضّل ألا تتجاوز ${LARGE_MAP_PX} بكسل.`,
          );
      } catch {
        /* size unknown: upload anyway */
      }
    }
    if (
      !["image/webp", "image/png", "image/jpeg"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      toast.error("اختر صورة WebP أو PNG أو JPEG لا يتجاوز حجمها 5 ميغابايت.");
      return;
    }
    setBusy(true);
    try {
      const extension =
        file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const path = `${folder}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from("map-assets")
        .upload(path, file, { contentType: file.type, cacheControl: "0" });
      if (error) throw error;
      const { data, error: signError } = await supabase.storage
        .from("map-assets")
        .createSignedUrl(path, 60);
      if (signError) throw signError;
      onChange(path, data.signedUrl);
      toast.success("تم رفع الصورة. احفظ التغييرات لتثبيتها.");
    } catch {
      toast.error("تعذّر رفع الصورة. لم تتغير الصورة السابقة.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="map-asset-upload">
      {display ? (
        <img
          src={display}
          alt=""
          onLoad={(event) => {
            const img = event.currentTarget;
            if (warnLarge && img.naturalWidth)
              setSize({ width: img.naturalWidth, height: img.naturalHeight });
          }}
        />
      ) : (
        <div className="artwork-placeholder">
          <span>الرسم قادم قريباً</span>
        </div>
      )}
      <label className="form-field">
        <span>{label}</span>
        <input
          type="file"
          accept="image/webp,image/png,image/jpeg"
          disabled={busy}
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </label>
      {value && <small>تم اختيار الصورة · 5 MB كحد أقصى</small>}
      {large && size && (
        <small className="form-warning" role="status">
          تنبيه: مقاس الصورة {size.width} × {size.height} بكسل، أكبر من {LARGE_MAP_PX} بكسل. قد تكون
          الخريطة بطيئة على الهواتف.
        </small>
      )}
      {busy && (
        <small>
          <Upload /> جارٍ الرفع…
        </small>
      )}
    </div>
  );
}

function pointFrom(event: ReactPointerEvent<HTMLElement>, element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return {
    x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
    y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
  };
}

function PlacementBoard({
  location,
  image,
  mode,
  selectedHotspot,
  onChange,
  onSelectHotspot,
  onAddHotspot,
}: {
  location: MapLocation;
  image: string;
  mode: "pin" | "hotspots";
  selectedHotspot: string | null;
  onChange: (location: MapLocation) => void;
  onSelectHotspot: (id: string) => void;
  onAddHotspot: (x: number, y: number) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string | null } | null>(null);
  // Same shape as on the website: scenes are shown at 16:9.
  const ratio = 16 / 9;
  const [zoom, setZoom] = useState(1);
  function changeZoom(next: number) {
    const box = scroller.current;
    const value = Math.min(4, Math.max(1, Math.round(next * 100) / 100));
    if (!box) return setZoom(value);
    // Keep the centre of the view in place while zooming.
    const cx = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth;
    const cy = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight;
    setZoom(value);
    requestAnimationFrame(() => {
      box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2;
      box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2;
    });
  }
  const moved = useRef(false);
  const suppressClick = useRef(false);
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current || !board.current) return;
    const point = pointFrom(event, board.current);
    moved.current = true;
    if (drag.current.id === null) onChange({ ...location, x_percent: point.x, y_percent: point.y });
    else
      onChange({
        ...location,
        hotspots: location.hotspots.map((h) =>
          h.id === drag.current?.id ? { ...h, x_percent: point.x, y_percent: point.y } : h,
        ),
      });
  }
  function endDrag() {
    if (moved.current) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 50);
    }
    drag.current = null;
    moved.current = false;
  }
  return (
    <div className="placement-shell">
      <div className="placement-zoom" role="group" aria-label="تكبير لوحة تحديد المواضع">
        <button
          type="button"
          onClick={() => changeZoom(zoom / 1.5)}
          disabled={zoom <= 1}
          aria-label="تصغير"
        >
          <Minus />
        </button>
        <span aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => changeZoom(zoom * 1.5)}
          disabled={zoom >= 4}
          aria-label="تكبير"
        >
          <Plus />
        </button>
      </div>
      <div
        ref={scroller}
        className="placement-board"
        data-mode={mode}
        style={{ aspectRatio: String(ratio) }}
      >
        <div
          ref={board}
          className="placement-surface"
          style={{ width: `${zoom * 100}%`, aspectRatio: String(ratio) }}
          onPointerMove={move}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={(event) => {
            if (suppressClick.current || !board.current) return;
            const point = pointFrom(
              event as unknown as ReactPointerEvent<HTMLElement>,
              board.current,
            );
            if (mode === "pin") onChange({ ...location, x_percent: point.x, y_percent: point.y });
            else onAddHotspot(point.x, point.y);
          }}
        >
          {image ? (
            <img src={image} alt="مساحة تحديد الموضع" draggable={false} />
          ) : (
            <div className="artwork-placeholder">
              <span>ارفع الصورة ثم اضغط لتحديد المواضع</span>
            </div>
          )}
          {mode === "pin" ? (
            <button
              type="button"
              className="editor-pin"
              style={{ left: `${location.x_percent}%`, top: `${location.y_percent}%` }}
              aria-label="اسحب الدبوس لتحديد المكان"
              onPointerDown={(e) => {
                e.stopPropagation();
                drag.current = { id: null };
                board.current?.setPointerCapture(e.pointerId);
              }}
            >
              <MapPin />
            </button>
          ) : (
            location.hotspots.map((hotspot, index) => (
              <button
                key={hotspot.id}
                type="button"
                className="editor-hotspot"
                data-kind={hotspot.kind}
                data-selected={selectedHotspot === hotspot.id}
                style={{ left: `${hotspot.x_percent}%`, top: `${hotspot.y_percent}%` }}
                aria-label={`نقطة ${index + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHotspot(hotspot.id);
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = { id: hotspot.id };
                  onSelectHotspot(hotspot.id);
                  board.current?.setPointerCapture(e.pointerId);
                }}
              >
                <Sparkles />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function AdminMap() {
  const { t } = useLanguage();
  const { data } = useSuspenseQuery(adventureMapQuery);
  const { data: stories } = useSuspenseQuery(adminQuery);
  const query = useQueryClient();
  const saveSettings = useServerFn(saveMapSettings);
  const saveCollection = useServerFn(saveMapCollection);
  const saveLocation = useServerFn(saveMapLocation);
  const removeLocation = useServerFn(deleteMapLocation);
  const reorder = useServerFn(saveMapOrder);
  const [settings, setSettings] = useState<MapSettings>(data.settings);
  const [collections, setCollections] = useState<MapCollection[]>(data.collections);
  const [collectionId, setCollectionId] = useState("");
  const [collection, setCollection] = useState<MapCollection | null>(null);
  const [locations, setLocations] = useState<MapLocation[]>(data.locations);
  const currentMap = collection ?? settings;
  const selectedStory = stories.find((story) => story.id === collectionId);
  const shownLocations = locations.filter((l) => !collectionId || l.story_id === collectionId);
  function chooseCollection(id: string) {
    setCollectionId(id);
    setCollection(id ? structuredClone(collections.find((c) => c.story_id === id) ?? collectionSchema.parse({ story_id: id })) : null);
    setDraft(null);
  }
  const [draft, setDraft] = useState<MapLocation | null>(null);
  const [locale, setLocale] = useState<Locale>("ar");
  const [hotspotId, setHotspotId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    await query.invalidateQueries({ queryKey: ["adventure-map"] });
    const fresh = await query.fetchQuery(adventureMapQuery);
    setLocations(fresh.locations);
    setSettings(fresh.settings);
    setCollections(fresh.collections);
  }
  async function persistSettings() {
    setBusy(true);
    try {
      if (collection) await saveCollection({ data: collection });
      else await saveSettings({ data: settings });
      await refresh();
      toast.success("تم حفظ إعدادات الخريطة.");
    } catch {
      toast.error("تعذّر حفظ إعدادات الخريطة.");
    } finally {
      setBusy(false);
    }
  }
  function edit(location: MapLocation) {
    setDraft(structuredClone(location));
    setHotspotId(location.hotspots[0]?.id ?? null);
    setLocale("ar");
  }
  async function persistLocation() {
    if (!draft) return;
    if (!draft.title_ar.trim()) {
      toast.error("العنوان العربي مطلوب.");
      return;
    }
    setBusy(true);
    try {
      await saveLocation({ data: draft });
      await refresh();
      toast.success("تم حفظ المكان والأسرار والتحدي.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "تعذّر حفظ المكان. راجع الحقول العربية والتحدي.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function moveLocation(id: string, offset: number) {
    const index = shownLocations.findIndex((l) => l.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= shownLocations.length) return;
    const next = [...shownLocations];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) return;
    next[index] = { ...swap, order_index: index + 1 };
    next[target] = { ...current, order_index: target + 1 };
    setLocations((rows) => rows.map((row) => next.find((l) => l.id === row.id) ?? row));
    try {
      await reorder({ data: { ids: next.map((l) => l.id) } });
      await refresh();
      toast.success("تم تغيير ترتيب الرحلة.");
    } catch {
      toast.error("تعذّر حفظ الترتيب.");
    }
  }
  async function confirmDelete(location: MapLocation) {
    if (!window.confirm(`حذف ${location.title_ar} وكل نقاطه؟ لا يمكن التراجع.`)) return;
    try {
      await removeLocation({ data: { id: location.id } });
      setLocations((rows) => rows.filter((l) => l.id !== location.id));
      if (draft?.id === location.id) setDraft(null);
      await refresh();
      toast.success("تم حذف المكان.");
    } catch {
      toast.error("تعذّر حذف المكان.");
    }
  }
  function updateHotspot(id: string, patch: Partial<MapHotspot>) {
    if (!draft) return;
    setDraft({
      ...draft,
      hotspots: draft.hotspots.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    });
  }
  const activeHotspot = draft?.hotspots.find((h) => h.id === hotspotId) ?? null;
  const field = (key: "title" | "subtitle" | "stamp_name" | "quiz_question") =>
    `${key}_${locale}` as const;
  const hotspotField = (key: "title" | "fact" | "speaker_name" | "dialogue") =>
    `${key}_${locale}` as const;

  return (
    <>
      <Header />
      <main className="site-width admin-map-page" dir="rtl">
        <Button asChild variant="ghost">
          <Link to="/admin">
            <ChevronLeft />
            {t("إدارة المكتبة")}
          </Link>
        </Button>
        <div className="admin-map-heading">
          <div>
            <p className="text-link">محرر الرحلة</p>
            <h1 className="section-label">خريطة المغامرات</h1>
          </div>
          <Button asChild variant="outline">
            <Link to="/$lang/map" params={{ lang: "ar" }}>
              فتح الخريطة
            </Link>
          </Button>
        </div>

        <aside className="clock-admin-help" aria-labelledby="clock-admin-help-title">
          <h2 id="clock-admin-help-title">لعبة «ساعة الجد السحرية»</h2>
          <p>
            صفحة الخريطة تبدأ الآن بساعة الجد: كل مكان يصبح محطة حول الساعة، مرتبة حسب أول سنة من 4
            أرقام في العنوان الفرعي (مثل «المغرب · 1921»). المكان بلا سنة يُعدّ «الحاضر» ويظهر عند
            الساعة 12. الخريطة القديمة ما زالت متاحة عبر زر «عرض الخريطة».
          </p>
          <ul>
            <li>
              <strong>صورة المشهد</strong> = المشهد الذي يصل إليه الطفل بعد السفر (16:9).
            </li>
            <li>
              <strong>نقاط «عنصر / معلومة»</strong> = أشياء مخبأة تظهر كلمعة صغيرة؛ يجب العثور عليها
              كلها لفتح المهمة.
            </li>
            <li>
              <strong>نقاط «شخصية / حوار»</strong> = أبطال يتحدثون في فقاعة؛ كل سطر جديد في الحوار
              يظهر بعد الضغط على «التالي».
            </li>
            <li>
              <strong>صورة الختم</strong> = رسم بطاقة البطل التي يربحها الطفل بعد حل التحدي.
            </li>
          </ul>
        </aside>

        <section className="map-admin-section">
          <div>
            <h2>طبقة القصة · Story layer</h2>
            <p>
              اختر قصة موجودة في المكتبة لتعديل خريطتها ومحطاتها. لا تُنشأ قصة أو مجموعة مستقلة هنا؛
              كل مجموعة مرتبطة بقصة موجودة.
            </p>
          </div>
          <label className="form-field">
            القصة التي تريد إدارتها
            <select value={collectionId} onChange={(e) => chooseCollection(e.target.value)}>
              <option value="">الخريطة المشتركة · Shared map</option>
              {stories.map((story) => (
                <option key={story.id} value={story.id}>
                  {story.title || "قصة بلا عنوان"}
                </option>
              ))}
            </select>
          </label>
          <p className="form-help">
            {collectionId
              ? shownLocations.length
                ? `${selectedStory?.title || "القصة المحددة"} · ${shownLocations.length} محطات مرتبطة. المكان الجديد سيرتبط بهذه القصة.`
                : "لا توجد محطات لهذه القصة بعد. أضف مكاناً جديداً لربط أول محطة بها."
              : "الخريطة المشتركة · تعرض جميع المحطات، والمكان الجديد لن يرتبط بقصة محددة."}
          </p>
        </section>

        <section className="map-admin-section">
          {collection && <AssetUpload
            key={`picture-${collectionId}`}
            label="صورة اختيار القصة · Collection picture"
            value={collection.picture_url}
            display={collection.picture_display}
            folder={`collections/${collectionId}/choice`}
            onChange={(path, preview) => setCollection({ ...collection, picture_url: path, picture_display: preview })}
          />}
          <div>
            <h2>صورة الخريطة ومسار الرحلة</h2>
            <p>الصورة الأصلية محفوظة بخصوصية وتظهر للزوار برابط مؤقت.</p>
            <p className="form-help">
              ارفع الخريطة بدقة 4K (بنسبة 16:9، ويُفضّل WebP)؛ صور المشاهد تظهر على الخريطة عندما
              يكبّر الأطفال على مكان ما.
            </p>
          </div>
          <AssetUpload
            key={`map-${collectionId}`}
            label="رفع أو استبدال صورة الخريطة"
            value={currentMap.map_image_url}
            display={currentMap.map_image_display}
            folder={collectionId ? `collections/${collectionId}/map` : "map"}
            warnLarge
            onChange={(path, preview) =>
              collection ? setCollection({ ...collection, map_image_url: path, map_image_display: preview }) : setSettings({ ...settings, map_image_url: path, map_image_display: preview })
            }
          />
          <label className="map-toggle">
            <input
              type="checkbox"
              checked={currentMap.show_travel_path}
              onChange={(e) => collection ? setCollection({ ...collection, show_travel_path: e.target.checked }) : setSettings({ ...settings, show_travel_path: e.target.checked })}
            />{" "}
            إظهار خط الرحلة الذهبي
          </label>
          <Button onClick={persistSettings} disabled={busy}>
            <Save />
            حفظ إعدادات الخريطة
          </Button>
        </section>

        <section className="map-admin-section">
          <div className="admin-map-heading">
            <div>
              <h2>الأماكن{selectedStory ? ` · ${selectedStory.title}` : ""}</h2>
              <p>
                {collectionId
                  ? "هذه محطات القصة المختارة. رتّبها أو أضف محطة جديدة مرتبطة بها."
                  : "هذه محطات الخريطة المشتركة. رتّبها، أو اختر قصة من طبقة القصة لعرض محطاتها."}
              </p>
            </div>
            <Button
              onClick={() => {
                const location = emptyLocation(
                  `place-${crypto.randomUUID()}`,
                  shownLocations.length + 1,
                );
                location.story_id = collectionId || null;
                setLocations([...locations, location]);
                edit(location);
              }}
            >
              <Plus />
              مكان جديد
            </Button>
          </div>
          <div className="location-admin-list">
            {shownLocations.map((location, index) => (
              <article key={location.id} className="location-admin-row">
                <span className="location-order">{index + 1}</span>
                <div>
                  <strong>{location.title_ar || "مكان بلا عنوان"}</strong>
                  <small>
                    {location.status === "active" ? "نشط" : "قريباً"} · {location.hotspots.length}{" "}
                    نقاط
                  </small>
                </div>
                <div className="admin-actions">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="تحريك لأعلى"
                    disabled={index === 0}
                    onClick={() => moveLocation(location.id, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="تحريك لأسفل"
                    disabled={index === shownLocations.length - 1}
                    onClick={() => moveLocation(location.id, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => edit(location)}>
                    تحرير
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="حذف المكان"
                    onClick={() => confirmDelete(location)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {draft && (
          <section className="map-admin-section location-editor">
            <div className="admin-map-heading">
              <div>
                <p className="text-link">تحرير المحطة</p>
                <h2>{draft.title_ar || "مكان جديد"}</h2>
              </div>
              <Button onClick={persistLocation} disabled={busy}>
                <Save />
                حفظ المكان
              </Button>
            </div>
            <div className="content-language-tabs" role="tablist" aria-label="لغة محتوى المكان">
              {languages.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={locale === l}
                  onClick={() => setLocale(l)}
                >
                  {languageNames[l]}
                  {l === "ar" && " · مطلوب"}
                </button>
              ))}
            </div>
            {locale !== "ar" && !draft[field("title")].trim() && (
              <p className="notice">هذه الترجمة فارغة؛ ستظهر للزوار الصيغة العربية حتى تضيفها.</p>
            )}
            <div className="map-form-grid">
              <label className="form-field">
                اسم المكان · {languageNames[locale]}
                <input
                  dir={direction(locale)}
                  value={draft[field("title")]}
                  onChange={(e) => setDraft({ ...draft, [field("title")]: e.target.value })}
                />
              </label>
              <label className="form-field">
                المكان والسنة · {languageNames[locale]}
                <input
                  dir={direction(locale)}
                  value={draft[field("subtitle")]}
                  onChange={(e) => setDraft({ ...draft, [field("subtitle")]: e.target.value })}
                />
              </label>
              <label className="form-field">
                سنة الساعة · Clock year
                <input type="number" min="1" max="9999" step="1" value={draft.clock_year ?? ""}
                  onChange={(e) => setDraft({ ...draft, clock_year: e.target.value ? Number(e.target.value) : null })} />
              </label>
              <label className="form-field">
                اسم الختم · {languageNames[locale]}
                <input
                  dir={direction(locale)}
                  value={draft[field("stamp_name")]}
                  onChange={(e) => setDraft({ ...draft, [field("stamp_name")]: e.target.value })}
                />
              </label>
              <label className="form-field">
                الحالة
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft({ ...draft, status: e.target.value as MapLocation["status"] })
                  }
                >
                  <option value="active">نشط</option>
                  <option value="coming_soon">قريباً</option>
                </select>
              </label>
            </div>

            <h3>موضع الدبوس</h3>
            <p className="form-help">
              اضغط على الصورة أو اسحب الدبوس. الإحداثيات تبقى مرتبطة بنفس النقطة عند تغيير حجم
              الشاشة.
            </p>
            <MapPinBoard
              imageKey={currentMap.map_image_url}
              imageUrl={currentMap.map_image_display}
              x={draft.x_percent}
              y={draft.y_percent}
              others={locations
                .filter((l) => l.id !== draft.id && l.story_id === draft.story_id)
                .map((l) => ({ id: l.id, x: l.x_percent, y: l.y_percent }))}
              onChange={(x, y) => setDraft({ ...draft, x_percent: x, y_percent: y })}
            />
            <div className="coordinate-fields">
              <label className="form-field">
                X %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={draft.x_percent}
                  onChange={(e) => setDraft({ ...draft, x_percent: Number(e.target.value) })}
                />
              </label>
              <label className="form-field">
                Y %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={draft.y_percent}
                  onChange={(e) => setDraft({ ...draft, y_percent: Number(e.target.value) })}
                />
              </label>
            </div>

            <div className="map-editor-subsection">
              <h3>صورة المكان والأسرار</h3>
              <AssetUpload
                label="رفع صورة المشهد بنسبة 16:9"
                value={draft.scene_image_url}
                display={draft.scene_image_display}
                folder={`scenes/${draft.id}`}
                onChange={(path, preview) =>
                  setDraft({ ...draft, scene_image_url: path, scene_image_display: preview })
                }
              />
              <p className="form-help">
                في لعبة الساعة: صورة المشهد هي المشهد نفسه، ونقاط «عنصر / معلومة» أشياء مخبأة يبحث
                عنها الطفل، ونقاط «شخصية / حوار» أبطال يتحدثون (اكتب كل جملة من الحوار في سطر
                مستقل).
              </p>
              <p className="form-help">
                اضغط على أي جزء من الصورة لإضافة نقطة. اسحب نقطة موجودة لتغيير مكانها، ثم حرّر
                محتواها في القائمة.
              </p>
              <PlacementBoard
                location={draft}
                image={draft.scene_image_display}
                mode="hotspots"
                selectedHotspot={hotspotId}
                onChange={setDraft}
                onSelectHotspot={setHotspotId}
                onAddHotspot={(x, y) => {
                  const hotspot = emptyHotspot(draft.id, x, y);
                  setDraft({ ...draft, hotspots: [...draft.hotspots, hotspot] });
                  setHotspotId(hotspot.id);
                }}
              />
              <div className="hotspot-editor-list">
                {draft.hotspots.map((hotspot, index) => (
                  <div
                    key={hotspot.id}
                    className="hotspot-editor-item"
                    data-selected={hotspotId === hotspot.id}
                  >
                    <button type="button" onClick={() => setHotspotId(hotspot.id)}>
                      <Sparkles />
                      {index + 1} · {hotspot.title_ar || "نقطة جديدة"}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="حذف النقطة"
                      onClick={() => {
                        setDraft({
                          ...draft,
                          hotspots: draft.hotspots.filter((h) => h.id !== hotspot.id),
                        });
                        setHotspotId(null);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
              </div>
              {activeHotspot && (
                <div className="hotspot-fields">
                  <div className="map-form-grid">
                    <label className="form-field">
                      نوع النقطة
                      <select
                        value={activeHotspot.kind}
                        onChange={(e) =>
                          updateHotspot(activeHotspot.id, {
                            kind: e.target.value as MapHotspot["kind"],
                          })
                        }
                      >
                        <option value="fact">عنصر / معلومة</option>
                        <option value="character">شخصية / حوار</option>
                      </select>
                    </label>
                    <label className="form-field">
                      عنوان النقطة · {languageNames[locale]}
                      <input
                        dir={direction(locale)}
                        value={activeHotspot[hotspotField("title")]}
                        onChange={(e) =>
                          updateHotspot(activeHotspot.id, {
                            [hotspotField("title")]: e.target.value,
                          })
                        }
                      />
                    </label>
                  </div>
                  {activeHotspot.kind === "fact" ? (
                    <label className="form-field">
                      المعلومة القصيرة · {languageNames[locale]}
                      <textarea
                        dir={direction(locale)}
                        value={activeHotspot[hotspotField("fact")]}
                        onChange={(e) =>
                          updateHotspot(activeHotspot.id, {
                            [hotspotField("fact")]: e.target.value,
                          })
                        }
                      />
                    </label>
                  ) : (
                    <div className="map-form-grid">
                      <label className="form-field">
                        اسم المتحدث · {languageNames[locale]}
                        <input
                          dir={direction(locale)}
                          value={activeHotspot[hotspotField("speaker_name")]}
                          onChange={(e) =>
                            updateHotspot(activeHotspot.id, {
                              [hotspotField("speaker_name")]: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="form-field">
                        جملة الحوار · {languageNames[locale]}
                        <textarea
                          dir={direction(locale)}
                          value={activeHotspot[hotspotField("dialogue")]}
                          onChange={(e) =>
                            updateHotspot(activeHotspot.id, {
                              [hotspotField("dialogue")]: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="map-editor-subsection">
              <h3>الختم والتحدي والقصة</h3>
              <AssetUpload
                label="رفع صورة الختم المربعة PNG الشفافة (رسم بطاقة البطل)"
                value={draft.stamp_image_url}
                display={draft.stamp_image_display}
                folder={`stamps/${draft.id}`}
                onChange={(path, preview) =>
                  setDraft({ ...draft, stamp_image_url: path, stamp_image_display: preview })
                }
              />
              <label className="form-field">
                سؤال التحدي · {languageNames[locale]}
                <textarea
                  dir={direction(locale)}
                  value={draft[field("quiz_question")]}
                  onChange={(e) => setDraft({ ...draft, [field("quiz_question")]: e.target.value })}
                />
              </label>
              <div className="quiz-admin-options">
                {draft.quiz_options.map((option, index) => (
                  <div key={option.id} className="quiz-admin-option">
                    <input
                      type="radio"
                      name="correct-option"
                      aria-label={`الإجابة الصحيحة ${index + 1}`}
                      checked={option.is_correct}
                      onChange={() =>
                        setDraft({
                          ...draft,
                          quiz_options: draft.quiz_options.map((o) => ({
                            ...o,
                            is_correct: o.id === option.id,
                          })),
                        })
                      }
                    />
                    <input
                      dir={direction(locale)}
                      aria-label={`نص الخيار ${index + 1}`}
                      value={option[`text_${locale}`]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          quiz_options: draft.quiz_options.map((o) =>
                            o.id === option.id ? { ...o, [`text_${locale}`]: e.target.value } : o,
                          ),
                        })
                      }
                    />
                    {option.is_correct && <Check />}
                  </div>
                ))}
              </div>
              <label className="form-field">
                القصة المرتبطة
                <select
                  value={draft.story_id ?? ""}
                  onChange={(e) => setDraft({ ...draft, story_id: e.target.value || null })}
                >
                  <option value="">بدون رابط قصة</option>
                  {stories.map((story) => (
                    <option key={story.id} value={story.id}>
                      {story.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Button onClick={persistLocation} disabled={busy}>
              <Save />
              حفظ كل تغييرات المكان
            </Button>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
