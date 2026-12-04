import { queryOptions } from "@tanstack/react-query";
import { getAdventureMap } from "./map.functions";

export const adventureMapQuery = queryOptions({
  queryKey: ["adventure-map"],
  queryFn: () => getAdventureMap(),
  staleTime: 30_000,
});
