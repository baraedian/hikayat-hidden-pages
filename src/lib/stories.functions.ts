import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { storySchema, type Story } from "./library";

function publicClient() {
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
      const story = storySchema.parse(row);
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
      return {
        ...story,
        cover_url: await image(story.cover_path),
        units: await Promise.all(
          story.units.map(async (u) => ({ ...u, image_url: await image(u.image_path) })),
        ),
      };
    }),
  );
}
export const listPublishedStories = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const { data, error } = await client
    .from("stories")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });
  if (error) throw new Error("تعذّر تحميل القصص. حاول مرة أخرى.");
  return withMedia(client, data ?? []);
});
export const getPublishedStory = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data: input }) => {
    const client = publicClient();
    const { data, error } = await client
      .from("stories")
      .select("*")
      .eq("id", input.id)
      .eq("published", true)
      .maybeSingle();
    if (error) throw new Error("تعذّر تحميل القصة");
    if (!data) return null;
    return (await withMedia(client, [data]))[0] ?? null;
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
    return withMedia(context.supabase, data ?? []);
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
    return data ? ((await withMedia(context.supabase, [data]))[0] ?? null) : null;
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
    const { error } = await context.supabase.from("stories").upsert(data);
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
