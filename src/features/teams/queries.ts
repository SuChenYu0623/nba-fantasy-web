import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type TeamSummary = components["schemas"]["TeamSummary"];

export function useTeams() {
  return useQuery<TeamSummary[], ApiError>({
    queryKey: ["teams"],
    queryFn: () => unwrap(() => api.GET("/api/teams")),
  });
}
