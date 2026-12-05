import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { storySchema, editionSchema, type Story } from "./library";
import { freshCoverUrl } from "./cover-media";

export function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("تعذّر الاتصال بالمكتبة");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
// Only called from stripped server handlers; never stores a session or privileged key.
async function withMedia(
  client: ReturnType<typeof publicClient>,
  rows: unknown[],
): Promise<Story[]> {
  return Promise.all(
    rows.map(async (row) => {
      // Drafts in protected previews may still have an empty title; public rows are validated by the DB.
      const story = storySchema.extend({ title: z.string() }).parse(row);
      async function image(path: string) {
        if (!path) return "";
        const { data } = await client.storage.from("story-media").createSignedUrl(path, 60);
        if (!data) return "";
        const serverOrigin = process.env["SUPABASE_URL"];
        const browserOrigin = import.meta.env["VITE_SUPABASE_URL"];
        return serverOrigin && browserOrigin
          ? data.signedUrl.replace(serverOrigin, browserOrigin)
          : data.signedUrl;
      }
      // Request the original object, never the image-transform endpoint. A fresh
      // cache key also protects existing covers uploaded with longer cache TTLs.
      const coverUrl = await image(story.cover_path);
      return {
        ...story,
        cover_url: coverUrl ? freshCoverUrl(coverUrl, crypto.randomUUID()) : "",
        audio_url: await image(story.audio_path ?? ""),
        video_url: await image(story.video_path ?? ""),
        units: await Promise.all(
          story.units.map(async (u) => ({
            ...u,
            image_url: await image(u.image_path),
            image_portrait_url: await image(u.image_portrait_path ?? ""),
          })),
        ),
      };
    }),
  );
}
const localeInput = z.enum(["ar", "fr", "en"]).default("ar");
export const listPublishedStories = createServerFn({ method: "GET" })
  .inputValidator(z.object({ locale: localeInput }).default({ locale: "ar" }))
  .handler(async ({ data: input }) => {
    const client = publicClient();
    const { data, error } = await client.rpc("public_story_editions", { _locale: input.locale });
    if (error) throw new Error("Unable to load stories");
    return withMedia(client, data ?? []);
  });
export const getPublishedStory = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().uuid(), locale: localeInput }))
  .handler(async ({ data: input }) => {
    const client = publicClient();
    const { data, error } = await client.rpc("public_story_editions", {
      _id: input.id,
      _locale: input.locale,
    });
    if (error) throw new Error("Unable to load story");
    return (await withMedia(client, data ?? []))[0] ?? null;
  });
export const availableLanguages = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { data: rows, error } = await publicClient()
      .from("story_translations")
      .select("locale")
      .eq("story_id", data.id)
      .eq("status", "published");
    if (error) throw new Error("Unable to load editions");
    return (rows ?? []).map((r) => localeInput.parse(r.locale));
  });
async function adminMedia(client: ReturnType<typeof publicClient>, rows: unknown[]) {
  const stories = await withMedia(client, rows);
  return Promise.all(
    stories.map(async (story) => {
      const { data, error } = await client
        .from("story_translations")
        .select("*")
        .eq("story_id", story.id);
      if (error) throw error;
      return { ...story, translations: (data ?? []).map((e) => editionSchema.parse(e)) };
    }),
  );
}
export const previewEdition = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), locale: localeInput }))
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Forbidden");
    const { data: row } = await context.supabase
      .from("stories")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return null;
    const { data: e } = await context.supabase
      .from("story_translations")
      .select("*")
      .eq("story_id", data.id)
      .eq("locale", data.locale)
      .maybeSingle();
    if (!e) return null;
    const shared = storySchema.parse(row);
    const edition = editionSchema.parse(e);
    return (
      (
        await withMedia(context.supabase, [
          {
            ...shared,
            ...edition,
            published: edition.status === "published",
            locale: data.locale,
            cover_path: edition.cover_path || shared.cover_path,
            units: shared.units.map((u) => {
              const x = edition.units.find((v) => v.id === u.id);
              return {
                ...u,
                title: x?.title ?? "",
                text: x?.text ?? "",
                text_without_diacritics: x?.text_without_diacritics ?? "",
                image_alt: x?.image_alt ?? "",
                image_path: x?.image_path || u.image_path,
              };
            }),
          },
        ])
      )[0] ?? null
    );
  });
export const listAdminStories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("هذا الحساب غير مخوّل لإدارة المكتبة.");
    const { data, error } = await context.supabase
      .from("stories")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error("تعذّر تحميل المسودات");
    return adminMedia(context.supabase, data ?? []);
  });
export const getAdminStory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data: input }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("هذا الحساب غير مخوّل لإدارة المكتبة.");
    const { data, error } = await context.supabase
      .from("stories")
      .select("*")
      .eq("id", input.id)
      .maybeSingle();
    if (error) throw new Error("تعذّر تحميل المسودة");
    return data ? ((await adminMedia(context.supabase, [data]))[0] ?? null) : null;
  });
export const saveStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(storySchema)
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("غير مسموح بتعديل المحتوى");
    const translations = data.translations ?? [
      editionSchema.parse({
        ...data,
        locale: "ar",
        status: data.published ? "published" : "draft",
      }),
    ];
    const { error } = await context.supabase.rpc("save_multilingual_story", {
      _story: JSON.parse(JSON.stringify({ ...data, translations })),
    });
    if (error) throw new Error("تعذّر الحفظ. تأكد من اكتمال المحتوى قبل النشر.");
    return { id: data.id };
  });
export const deleteStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("غير مسموح بحذف المحتوى");
    const { error } = await context.supabase.from("stories").delete().eq("id", data.id);
    if (error) throw new Error("تعذّر حذف القصة");
    // Folder-scoped cleanup is best-effort; unreferenced files stay private even if cleanup fails.
    const { data: files } = await context.supabase.storage.from("story-media").list(data.id);
    if (files?.length)
      await context.supabase.storage
        .from("story-media")
        .remove(files.map((f) => `${data.id}/${f.name}`));
    return { deleted: true };
  });
