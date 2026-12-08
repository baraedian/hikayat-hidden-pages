import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { publicClient } from "./stories.functions";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const settingsSchema = z.object({
  logos: z.record(z.string(), z.object({ path: z.string(), alt: z.string() })),
  categories: z.array(z.object({ id: z.string(), ar: z.string(), fr: z.string(), en: z.string() })),
  slides: z
    .array(
      z.object({
        id: z.string(),
        path: z.string(),
        title: z.object({ ar: z.string(), fr: z.string(), en: z.string() }),
        text: z.object({ ar: z.string(), fr: z.string(), en: z.string() }),
      }),
    )
    .default([]),
});
export type Settings = z.infer<typeof settingsSchema>;
export const getSettings = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const { data, error } = await client
    .from("site_settings")
    .select("logos,categories,slides")
    .eq("id", "site")
    .single();
  if (error) throw new Error("Unable to load settings");
  const settings = settingsSchema.parse(data);
  const urls: Record<string, string> = {};
  for (const [locale, logo] of Object.entries(settings.logos)) {
    if (!logo.path) continue;
    const { data: signed } = await client.storage
      .from("story-media")
      .createSignedUrl(logo.path, 60);
    if (signed)
      urls[locale] = signed.signedUrl.replace(
        process.env["SUPABASE_URL"] ?? "",
        import.meta.env["VITE_SUPABASE_URL"] ?? "",
      );
  }
  const slideUrls: Record<string, string> = {};
  for (const slide of settings.slides) {
    if (!slide.path) continue;
    const { data: signed } = await client.storage
      .from("story-media")
      .createSignedUrl(slide.path, 60);
    if (signed)
      slideUrls[slide.id] = signed.signedUrl.replace(
        process.env["SUPABASE_URL"] ?? "",
        import.meta.env["VITE_SUPABASE_URL"] ?? "",
      );
  }
  return { ...settings, urls, slideUrls };
});
export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(settingsSchema)
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Forbidden");
    const { error } = await context.supabase.from("site_settings").upsert({ id: "site", ...data });
    if (error) throw error;
    return { saved: true };
  });
