import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type TeamSummary = components["schemas"]["TeamSummary"];
export type TeamDetail = components["schemas"]["TeamDetail"];
export type PerGame = components["schemas"]["PerGame"];
export type TeamPlayer = components["schemas"]["TeamPlayer"];

export function useTeams() {
  return useQuery<TeamSummary[], ApiError>({
    queryKey: ["teams"],
    queryFn: () => unwrap(() => api.GET("/api/teams")),
  });
}

/** 省略 season、view：API 取最新季與該季預設檢視（有季中快照為 inseason）。隊名由 openapi-fetch 編碼。 */
export function useTeamDetail(team: string) {
  return useQuery<TeamDetail, ApiError>({
    queryKey: ["team", team],
    queryFn: () => unwrap(() => api.GET("/api/teams/{team}", { params: { path: { team } } })),
  });
}
