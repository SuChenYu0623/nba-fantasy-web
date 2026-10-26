import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Matchup = components["schemas"]["Matchup"];
export type Swaps = components["schemas"]["Swaps"];

/** team 省略時 API 回我的隊（my_team），season 省略時取最新一季。換隊不保留舊資料（顯示骨架）。 */
export function useMatchup(team?: string) {
  return useQuery<Matchup, ApiError>({
    queryKey: ["matchup", team ?? null],
    queryFn: () => unwrap(() => api.GET("/api/matchup", { params: { query: { team } } })),
  });
}

/** 試算以該隊最新 matchup 執行為基準；drop 為 null（尚未選人）時不呼叫。換「簽入」不需重取，選項已含全部 FA 的結果。 */
export function useSwaps(team: string | undefined, drop: string | null) {
  return useQuery<Swaps, ApiError>({
    queryKey: ["swaps", team ?? null, drop],
    queryFn: () =>
      unwrap(() => api.GET("/api/matchup/swaps", { params: { query: { drop: drop as string, team } } })),
    enabled: drop !== null,
  });
}
