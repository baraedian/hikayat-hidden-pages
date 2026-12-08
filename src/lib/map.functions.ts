import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicClient } from "./stories.functions";
import {
  hotspotSchema,
  locationSchema,
  settingsSchema,
  collectionSchema,
  type AdventureMapData,
} from "./adventure-map";

type Client = ReturnType<typeof publicClient>;
async function requireAdmin(context: { supabase: Client; userId: string }) {
  const { data: allowed } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!allowed) throw new Error("Forbidden");
}
async function artworkUrl(client: Client, path: string) {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  const { data } = await client.storage.from("map-assets").createSignedUrl(path, 60);
  if (!data) return "";
  const serverOrigin = process.env["SUPABASE_URL"];
  const browserOrigin = import.meta.env["VITE_SUPABASE_URL"];
  return serverOrigin && browserOrigin
    ? data.signedUrl.replace(serverOrigin, browserOrigin)
    : data.signedUrl;
}
async function composeMap(client: Client): Promise<AdventureMapData> {
  const [
    { data: settingsRow, error: settingsError },
    { data: rows, error },
    { data: hotspotRows, error: hotspotError },
    { data: collectionRows, error: collectionError },
  ] = await Promise.all([
    client
      .from("map_settings")
      .select("map_image_url,show_travel_path")
      .eq("id", "map")
      .maybeSingle(),
    client.from("map_locations").select("*").order("order_index"),
    client.from("map_hotspots").select("*"),
    client.from("map_collections").select("*"),
  ]);
  if (settingsError || error || hotspotError || collectionError) throw new Error("Unable to load adventure map");
  const settings = settingsSchema.parse(settingsRow ?? {});
  const locations = await Promise.all(
    (rows ?? []).map(async (row) => ({
      ...locationSchema.parse({ ...row, hotspots: [] }),
      scene_image_display: await artworkUrl(client, row.scene_image_url),
      stamp_image_display: await artworkUrl(client, row.stamp_image_url),
      hotspots: (hotspotRows ?? [])
        .filter((h) => h.location_id === row.id)
        .map((h) => hotspotSchema.parse(h)),
    })),
  );
  return {
    settings: { ...settings, map_image_display: await artworkUrl(client, settings.map_image_url) },
    locations,
    collections: await Promise.all((collectionRows ?? []).map(async (row) => ({
      ...collectionSchema.parse(row),
      picture_display: await artworkUrl(client, row.picture_url),
      map_image_display: await artworkUrl(client, row.map_image_url),
    }))),
  };
}

export const saveMapCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(collectionSchema)
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { picture_display: _picture, map_image_display: _map, ...row } = data;
    const { error } = await context.supabase.from("map_collections").upsert(row);
    if (error) throw new Error("Unable to save story collection");
    return { saved: true };
  });

export const getAdventureMap = createServerFn({ method: "GET" }).handler(async () =>
  composeMap(publicClient()),
);

export const getAdventureMapPreview = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const { data, error } = await client
    .from("map_settings")
    .select("map_image_url")
    .eq("id", "map")
    .maybeSingle();
  if (error) throw new Error("Unable to load adventure map preview");
  return artworkUrl(client, data?.map_image_url ?? "");
});

export const saveMapSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(settingsSchema)
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("map_settings").upsert({
      id: "map",
      map_image_url: data.map_image_url,
      show_travel_path: data.show_travel_path,
    });
    if (error) throw new Error("Unable to save map settings");
    return { saved: true };
  });

const saveLocationSchema = locationSchema.superRefine((location, ctx) => {
  if (!location.title_ar.trim())
    ctx.addIssue({ code: "custom", message: "Arabic title is required" });
  if (location.status === "active") {
    if (!location.quiz_question_ar.trim())
      ctx.addIssue({ code: "custom", message: "Arabic quiz question is required" });
    if (
      location.quiz_options.length !== 3 ||
      location.quiz_options.filter((o) => o.is_correct).length !== 1
    )
      ctx.addIssue({
        code: "custom",
        message: "The quiz needs three options and one correct answer",
      });
    if (location.quiz_options.some((o) => !o.text_ar.trim()))
      ctx.addIssue({ code: "custom", message: "Every quiz option needs Arabic text" });
  }
  for (const hotspot of location.hotspots) {
    if (!hotspot.title_ar.trim())
      ctx.addIssue({ code: "custom", message: "Every hotspot needs an Arabic title" });
    if (hotspot.kind === "fact" && !hotspot.fact_ar.trim())
      ctx.addIssue({ code: "custom", message: "Every fact needs Arabic text" });
    if (
      hotspot.kind === "character" &&
      (!hotspot.speaker_name_ar.trim() || !hotspot.dialogue_ar.trim())
    )
      ctx.addIssue({
        code: "custom",
        message: "Characters need an Arabic speaker name and dialogue",
      });
  }
});

export const saveMapLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(saveLocationSchema)
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const {
      hotspots,
      scene_image_display: _sceneDisplay,
      stamp_image_display: _stampDisplay,
      ...location
    } = data;
    const { error } = await context.supabase.from("map_locations").upsert(location);
    if (error) throw new Error("Unable to save location");
    const { data: existing, error: readError } = await context.supabase
      .from("map_hotspots")
      .select("id")
      .eq("location_id", data.id);
    if (readError) throw new Error("Unable to update hotspots");
    const keep = new Set(hotspots.map((h) => h.id));
    const removed = (existing ?? []).filter((h) => !keep.has(h.id)).map((h) => h.id);
    if (removed.length) {
      const { error: deleteError } = await context.supabase
        .from("map_hotspots")
        .delete()
        .in("id", removed);
      if (deleteError) throw new Error("Unable to remove old hotspots");
    }
    if (hotspots.length) {
      const { error: hotspotError } = await context.supabase.from("map_hotspots").upsert(hotspots);
      if (hotspotError) throw new Error("Unable to save hotspots");
    }
    return { id: data.id };
  });

export const deleteMapLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("map_locations").delete().eq("id", data.id);
    if (error) throw new Error("Unable to delete location");
    return { deleted: true };
  });

export const saveMapOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ ids: z.array(z.string().min(1)) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    for (const [index, id] of data.ids.entries()) {
      const { error } = await context.supabase
        .from("map_locations")
        .update({ order_index: index + 1 })
        .eq("id", id);
      if (error) throw new Error("Unable to reorder locations");
    }
    return { saved: true };
  });
