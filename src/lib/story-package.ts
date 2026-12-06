/**
 * Browser side of story import: reads .zip files (fflate, lazy-loaded) and dropped folders
 * into package entries, measures pictures and builds the import plans.
 */
import {
  IMAGE_FILE,
  decodeText,
  groupStories,
  isJunkPath,
  mapPool,
  normalizePath,
  planStory,
  storyTextLocale,
  type ImportLocale,
  type PackageFile,
  type PictureFile,
  type PlannedStory,
} from "./story-import";

export interface PackageEntry extends PackageFile {
  name: string;
  blob: Blob;
}

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
};
export const mimeOf = (name: string) =>
  MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

const loadZip = () => import("fflate");

/** Bytes of a Blob (FileReader fallback for older engines). */
export async function readBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") return new Uint8Array(await blob.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Modification times from the zip's central directory (fflate does not expose them):
 * the extended-timestamp field when present, else the DOS date. Names are decoded the
 * same way fflate decodes them, so they match its keys.
 */
export function zipModifiedTimes(bytes: Uint8Array): Map<string, number> {
  const times = new Map<string, number>();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) return times;
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const utf8 = new TextDecoder("utf-8");
  for (let n = 0; n < count && offset + 46 <= bytes.length; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const flags = view.getUint16(offset + 8, true);
    const time = view.getUint16(offset + 12, true);
    const date = view.getUint16(offset + 14, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
    const name = flags & 0x800 ? utf8.decode(nameBytes) : String.fromCharCode(...nameBytes);
    let modified = new Date(
      1980 + (date >> 9),
      ((date >> 5) & 15) - 1,
      date & 31,
      time >> 11,
      (time >> 5) & 63,
      (time & 31) * 2,
    ).getTime();
    // Extended timestamp extra field (0x5455) holds the exact Unix time.
    let extra = offset + 46 + nameLength;
    const extraEnd = extra + extraLength;
    while (extra + 4 <= extraEnd) {
      const id = view.getUint16(extra, true);
      const size = view.getUint16(extra + 2, true);
      if (id === 0x5455 && size >= 5 && view.getUint8(extra + 4) & 1)
        modified = view.getUint32(extra + 5, true) * 1000;
      extra += 4 + size;
    }
    times.set(name, modified);
    offset = extraEnd + commentLength;
  }
  return times;
}

/** Unzips one package; paths are prefixed with the zip's name so several zips never collide. */
export async function readZip(file: Blob & { name: string }): Promise<PackageEntry[]> {
  const bytes = await readBytes(file);
  const { unzip } = await loadZip();
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    unzip(bytes, { filter: (f) => !f.name.endsWith("/") && !isJunkPath(f.name) }, (error, data) =>
      error ? reject(error) : resolve(data),
    ),
  );
  const times = zipModifiedTimes(bytes);
  const prefix = file.name.replace(/\.zip$/i, "").trim() || "package";
  return Object.entries(files).map(([name, data]) => {
    const path = normalizePath(`${prefix}/${name}`);
    const base = path.split("/").pop() ?? path;
    return {
      path,
      name: base,
      size: data.byteLength,
      lastModified: times.get(name) ?? 0,
      blob: new Blob([data as BlobPart], { type: mimeOf(base) }),
    };
  });
}

function fromFile(file: File, path: string): PackageEntry {
  return {
    path: normalizePath(path),
    name: file.name,
    size: file.size,
    lastModified: file.lastModified,
    blob: file,
  };
}

/** Files from an <input> (zips, or a folder picked with webkitdirectory). */
export async function readFileList(files: File[]): Promise<PackageEntry[]> {
  const out: PackageEntry[] = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) out.push(...(await readZip(file)));
    else out.push(fromFile(file, file.webkitRelativePath || file.name));
  }
  return out;
}

type Entry = FileSystemEntry;
const isFile = (e: Entry): e is FileSystemFileEntry => e.isFile;
const isDirectory = (e: Entry): e is FileSystemDirectoryEntry => e.isDirectory;

async function walk(entry: Entry, out: File[], paths: string[]) {
  if (isFile(entry)) {
    const file = await new Promise<File>((resolve, reject) => entry.file(resolve, reject));
    out.push(file);
    paths.push(entry.fullPath.replace(/^\//, ""));
  } else if (isDirectory(entry)) {
    const reader = entry.createReader();
    // readEntries returns the folder in batches until it returns an empty list.
    for (;;) {
      const batch = await new Promise<Entry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject),
      );
      if (!batch.length) break;
      for (const child of batch) await walk(child, out, paths);
    }
  }
}

/** Dropped zips and/or folders (drag & drop). */
export async function readDrop(transfer: DataTransfer): Promise<PackageEntry[]> {
  const entries = [...transfer.items]
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((e): e is Entry => e !== null);
  if (!entries.length) return readFileList([...transfer.files]);
  const files: File[] = [];
  const paths: string[] = [];
  for (const entry of entries) await walk(entry, files, paths);
  const out: PackageEntry[] = [];
  for (const [i, file] of files.entries()) {
    if (/\.zip$/i.test(file.name)) out.push(...(await readZip(file)));
    else out.push(fromFile(file, paths[i] ?? file.name));
  }
  return out;
}

/** Real pixel size of a picture (0 × 0 when the browser cannot read it). */
export async function measurePicture(blob: Blob): Promise<{ width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: 0, height: 0 };
  }
}

export interface PackagePlan {
  stories: PlannedStory[];
  /** Files outside any story folder. */
  stray: string[];
  /** Package path → entry, for thumbnails and uploads. */
  entries: Map<string, PackageEntry>;
}

export async function planPackage(
  entries: PackageEntry[],
  measure = measurePicture,
): Promise<PackagePlan> {
  const { stories, stray } = groupStories(entries);
  const plans: PlannedStory[] = [];
  for (const story of stories) {
    const texts: Partial<Record<ImportLocale, string>> = {};
    const pictures: PictureFile[] = [];
    const others: PackageFile[] = [];
    const images = story.files.filter((f) => IMAGE_FILE.test(f.name));
    for (const file of story.files) {
      const locale = storyTextLocale(file.path);
      if (
        locale &&
        file.path.slice(0, file.path.lastIndexOf("/") + 1) ===
          (story.folder ? `${story.folder}/` : "")
      )
        texts[locale] = decodeText(await readBytes(file.blob));
      else if (!IMAGE_FILE.test(file.name)) others.push(file);
    }
    await mapPool(images, 4, async (file) => {
      pictures.push({ ...file, ...(await measure(file.blob)) });
    });
    pictures.sort((a, b) => a.path.localeCompare(b.path));
    plans.push(planStory({ folder: story.folder, texts, pictures, others }));
  }
  return {
    stories: plans,
    // A README next to the story folders is expected, not a problem.
    stray: stray.map((f) => f.path).filter((path) => !/(^|\/)read[\s_-]?me[^/]*$/i.test(path)),
    entries: new Map(entries.map((e) => [e.path, e])),
  };
}

/* ───────────── Example package ───────────── */

const EXAMPLE_AR = `إِيدِيرُ فِي مَرْتِيل
hero: إِيدِير
place: مَرْتِيل
year: 1950

01 | الوُصُولُ إِلَى البَحْرِ
وَصَلَ إِيدِيرُ إِلَى شَاطِئِ مَرْتِيلَ مَعَ جَدِّهِ فِي صَبَاحٍ مُشْمِسٍ.

كَانَ البَحْرُ أَزْرَقَ وَاسِعًا.
───────────────
02 | القَارِبُ القَدِيمُ
رَأَى إِيدِيرُ قَارِبًا خَشَبِيًّا قَدِيمًا عَلَى الرَّمْلِ.
───────────────
مُلْحَقٌ: كَلِمَاتٌ جَدِيدَةٌ
مَرْتِيل: مَدِينَةٌ سَاحِلِيَّةٌ فِي شَمَالِ المَغْرِبِ.
`;
const EXAMPLE_FR = `Idir à Martil
hero: Idir
place: Martil
year: 1950

01 | L’arrivée à la mer
Idir arrive sur la plage de Martil avec son grand-père.
───────────────
02 | Le vieux bateau
Idir voit un vieux bateau en bois sur le sable.
───────────────
Annexe : mots nouveaux
Martil : ville côtière du nord du Maroc.
`;
const EXAMPLE_EN = `title: Idir in Martil
description: Idir discovers the sea with his grandfather.
age: 9-11
hero: Idir
place: Martil
year: 1950
author: —
illustrator: —

01 | Arriving at the sea
Idir arrives at Martil beach with his grandfather.
───────────────
02 | The old boat
Idir sees an old wooden boat on the sand.
───────────────
Appendix: new words
Martil: a coastal town in northern Morocco.
`;
const EXAMPLE_README = `HOW TO PREPARE STORIES FOR IMPORT
==================================

One folder per story (put several folders in one zip, or use several zips):

  my-stories.zip
    idir-martil/
      story-ar.txt        required (Arabic, with diacritics)
      story-fr.txt        optional
      story-en.txt        optional
      cover-ar.jpg        optional covers: cover-ar / cover-fr / cover-en (.jpg .png .webp)
      P01 16x9.jpg        page 1, landscape picture (phone)
      P01 3x4.jpg         page 1, portrait picture (desktop)
      P02_16x9_fog.jpg    page 2 …
      03.png              page 3 …

Text files (UTF-8):
  - Optional header lines at the top, "key: value", before the first page:
      title, description, age, hero, place, year, author, illustrator
    Without a "title:" line, the first line of the file is the title.
  - Each page starts with a line "01 | Page title"; its text follows until the next page.
  - Lines made only of ─ or - are ignored.
  - A last section starting with "ملحق" / "Annexe" / "Appendix" becomes an extra last page.

Pictures:
  - The page number is read from the start of the file name: "P07 3x4.jpg", "P07_16x9_ab12_2K.jpg", "07.png".
  - The real picture size decides: portrait (taller) = desktop picture, landscape (wider) = phone picture.
  - Two files for the same page and orientation: the one with "fog" in its name wins, else the newest.

With hero + place + year in the Arabic header, a "coming soon" place is added to the adventure map.
Everything is imported as a DRAFT: nothing is published automatically.
`;

async function examplePicture(width: number, height: number, label: string): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#8ec5e8");
  gradient.addColorStop(1, "#f4d9a0");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#9e1b1b";
  ctx.font = `bold ${Math.round(Math.min(width, height) / 6)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, width / 2, height / 2);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/png"),
  );
  return new Uint8Array(await blob.arrayBuffer());
}

/** A small, valid example package to download from the import screen. */
export async function buildExampleZip(): Promise<Blob> {
  const { zipSync, strToU8 } = await loadZip();
  const folder = "idir-martil";
  const zip = zipSync({
    "README.txt": strToU8(EXAMPLE_README),
    [`${folder}/story-ar.txt`]: strToU8(EXAMPLE_AR),
    [`${folder}/story-fr.txt`]: strToU8(EXAMPLE_FR),
    [`${folder}/story-en.txt`]: strToU8(EXAMPLE_EN),
    [`${folder}/cover-ar.png`]: await examplePicture(600, 800, "cover"),
    [`${folder}/P01 16x9.png`]: await examplePicture(640, 360, "P01"),
    [`${folder}/P01 3x4.png`]: await examplePicture(360, 480, "P01"),
    [`${folder}/P02 16x9.png`]: await examplePicture(640, 360, "P02"),
    [`${folder}/P02 3x4.png`]: await examplePicture(360, 480, "P02"),
  });
  return new Blob([zip as BlobPart], { type: "application/zip" });
}
