import { queryOptions } from "@tanstack/react-query";
import {
  listPublishedStories,
  getPublishedStory,
  getAdminStory,
  listAdminStories,
} from "./stories.functions";
export const libraryQuery = queryOptions({
  queryKey: ["published-stories"],
  queryFn: () => listPublishedStories(),
  staleTime: 30_000,
});
export const storyQuery = (id: string) =>
  queryOptions({
    queryKey: ["published-story", id],
    queryFn: () => getPublishedStory({ data: { id } }),
    staleTime: 30_000,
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
