import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Matchup = components["schemas"]["Matchup"];

/** team 省略時 API 回我的隊（my_team），season 省略時取最新一季。換隊不保留舊資料（顯示骨架）。 */
export function useMatchup(team?: string) {
  return useQuery<Matchup, ApiError>({
    queryKey: ["matchup", team ?? null],
    queryFn: () => unwrap(() => api.GET("/api/matchup", { params: { query: { team } } })),
  });
}
