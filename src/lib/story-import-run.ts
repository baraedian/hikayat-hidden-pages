/**
 * Runs the import of one planned story: uploads its pictures (3 at a time, with retries),
 * saves it as a DRAFT with the existing save transaction, then adds a "coming soon" map
 * place when the header asks for one. Progress is remembered so a closed tab can resume.
 */
import type { StoryInput } from "./library";
import type { MapLocation } from "./adventure-map";
import {
  buildMapLocation,
  buildStoryInput,
  mapPool,
  uploadKey,
  withRetry,
  type ImportMemory,
  type PlannedStory,
} from "./story-import";

export interface RunFile {
  path: string;
  name: string;
  size: number;
  blob: Blob;
}

export interface ImportDeps {
  /** Uploads one file to the private story-media bucket at `storagePath`. */
  upload: (file: RunFile, storagePath: string) => Promise<void>;
  save: (input: StoryInput) => Promise<void>;
  locations: () => Promise<
    Pick<MapLocation, "title_ar" | "title_fr" | "title_en" | "story_id" | "order_index">[]
  >;
  saveLocation: (location: MapLocation) => Promise<void>;
  newId: () => string;
  readMemory: (key: string) => ImportMemory | undefined;
  writeMemory: (key: string, memory: ImportMemory) => void;
  wait?: (ms: number) => Promise<void>;
}

export interface ImportProgress {
  uploaded: number;
  total: number;
  step: "upload" | "save" | "map" | "done";
}

export interface ImportResult {
  storyId: string;
  location: "created" | "skipped" | "none";
}

/** Package paths of every picture the story uses (page pictures and covers), once each. */
export function picturesToUpload(plan: PlannedStory): string[] {
  const paths = new Set<string>();
  for (const page of plan.pages) {
    if (page.landscape) paths.add(page.landscape);
    if (page.portrait) paths.add(page.portrait);
  }
  for (const cover of Object.values(plan.covers)) if (cover) paths.add(cover);
  return [...paths];
}

const extension = (name: string) =>
  name
    .split(".")
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "bin";

export async function importStory(
  plan: PlannedStory,
  files: Map<string, RunFile>,
  deps: ImportDeps,
  onProgress: (progress: ImportProgress) => void = () => {},
): Promise<ImportResult> {
  const previous = deps.readMemory(plan.key);
  const memory: ImportMemory = {
    storyId: previous?.storyId ?? deps.newId(),
    unitIds: { ...previous?.unitIds },
    uploads: { ...previous?.uploads },
    saved: false,
    ...(previous?.location ? { location: previous.location } : {}),
  };
  for (const page of plan.pages) memory.unitIds[page.key] ??= deps.newId();
  deps.writeMemory(plan.key, memory);

  const wanted = picturesToUpload(plan)
    .map((path) => files.get(path))
    .filter((f): f is RunFile => !!f);
  const uploaded: Record<string, string> = {};
  let done = 0;
  const report = (step: ImportProgress["step"]) =>
    onProgress({ uploaded: done, total: wanted.length, step });
  report("upload");
  await mapPool(wanted, 3, async (file) => {
    const key = uploadKey(file);
    let storagePath = memory.uploads[key];
    if (!storagePath) {
      storagePath = `${memory.storyId}/${deps.newId()}.${extension(file.name)}`;
      const target = storagePath;
      await withRetry(() => deps.upload(file, target), 4, deps.wait);
      memory.uploads[key] = storagePath;
      deps.writeMemory(plan.key, memory);
    }
    uploaded[file.path] = storagePath;
    done++;
    report("upload");
  });

  report("save");
  await withRetry(
    () => deps.save(buildStoryInput(plan, memory.storyId, memory.unitIds, uploaded)),
    3,
    deps.wait,
  );
  memory.saved = true;
  deps.writeMemory(plan.key, memory);

  let location: ImportResult["location"] = "none";
  const header = plan.headers.ar;
  if (header?.hero && header.place && header.year) {
    report("map");
    if (memory.location) location = memory.location;
    else {
      const place = buildMapLocation(plan, memory.storyId, await deps.locations(), deps.newId());
      if (place) await withRetry(() => deps.saveLocation(place), 3, deps.wait);
      location = place ? "created" : "skipped";
      memory.location = location;
      deps.writeMemory(plan.key, memory);
    }
  }
  report("done");
  return { storyId: memory.storyId, location };
}
