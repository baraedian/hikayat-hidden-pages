import { queryOptions } from "@tanstack/react-query";
import {
  listPublishedStories,
  getPublishedStory,
  getAdminStory,
  listAdminStories,
  previewEdition,
  availableLanguages,
} from "./stories.functions";
export const localizedLibraryQuery = (locale: "ar" | "fr" | "en") =>
  queryOptions({
    queryKey: ["published-stories", locale],
    queryFn: () => listPublishedStories({ data: { locale } }),
    staleTime: 30_000,
    refetchInterval: 45_000,
  });
export const libraryQuery = localizedLibraryQuery("ar");
export const storyQuery = (id: string, locale: "ar" | "fr" | "en" = "ar") =>
  queryOptions({
    queryKey: ["published-story", id, locale],
    queryFn: () => getPublishedStory({ data: { id, locale } }),
    staleTime: 30_000,
    refetchInterval: 45_000,
  });
export const adminQuery = queryOptions({
  queryKey: ["admin-stories"],
  queryFn: () => listAdminStories(),
  staleTime: 0,
});
export const adminStoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["admin-story", id],
    queryFn: () => getAdminStory({ data: { id } }),
    staleTime: 0,
  });

export const previewQuery = (id: string, locale: "ar" | "fr" | "en") =>
  queryOptions({
    queryKey: ["preview-edition", id, locale],
    queryFn: () => previewEdition({ data: { id, locale } }),
    staleTime: 0,
  });
export const languagesQuery = (id: string) =>
  queryOptions({
    queryKey: ["story-languages", id],
    queryFn: () => availableLanguages({ data: { id } }),
    staleTime: 0,
  });
