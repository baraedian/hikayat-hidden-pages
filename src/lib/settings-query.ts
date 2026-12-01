import { queryOptions } from "@tanstack/react-query";
import { getSettings } from "./settings.functions";
export const settingsQuery = queryOptions({
  queryKey: ["site-settings"],
  queryFn: () => getSettings(),
  staleTime: 30000,
  refetchInterval: 45000,
});
