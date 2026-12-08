import { queryOptions } from "@tanstack/react-query";
import { getAdventureMap, getAdventureMapPreview } from "./map.functions";

export const adventureMapQuery = queryOptions({
  queryKey: ["adventure-map"],
  queryFn: () => getAdventureMap(),
  staleTime: 30_000,
});

export const adventureMapPreviewQuery = queryOptions({
  queryKey: ["adventure-map-preview"],
  queryFn: () => getAdventureMapPreview(),
  staleTime: 30_000,
});
