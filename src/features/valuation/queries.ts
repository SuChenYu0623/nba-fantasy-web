import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type ValuationList = components["schemas"]["ValuationList"];
export type Valuation = components["schemas"]["PlayerValuation"];
export type View = ValuationList["meta"]["view"];
export type PlayerDetail = components["schemas"]["PlayerDetail"];
export type HistoryPoint = components["schemas"]["HistoryPoint"];

export function useValuations(view?: View) {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations", view ?? null],
    queryFn: () => unwrap(() => api.GET("/api/valuations", { params: { query: { view } } })),
    placeholderData: keepPreviousData, // 切換檢視時保留舊表，不閃骨架
  });
}

export function usePlayerDetail(playerId: string | null, season: number | undefined, view?: View) {
  return useQuery<PlayerDetail, ApiError>({
    queryKey: ["valuation", season, view ?? null, playerId],
    queryFn: () =>
      unwrap(() =>
        api.GET("/api/valuations/{player_id}", { params: { path: { player_id: playerId! }, query: { season, view } } })),
    enabled: playerId !== null && season !== undefined,
  });
}

export function usePlayerHistory(playerId: string, season: number | undefined) {
  return useQuery<HistoryPoint[], ApiError>({
    queryKey: ["history", season, playerId],
    queryFn: () =>
      unwrap(() =>
        api.GET("/api/valuations/{player_id}/history", { params: { path: { player_id: playerId }, query: { season } } })),
    enabled: season !== undefined,
  });
}

/**
 * 省略 view：API 回該季的預設檢視（有季中快照為 inseason）。
 * 交易建議頁等知道季別才查（enabled 預設）；隊伍頁回應沒有季別，傳 enabled 直接查最新季（API 省略 season 時取最新季）。
 */
export function useValuationMeta(season: number | undefined, enabled = season !== undefined) {
  return useQuery<ValuationList["meta"], ApiError>({
    queryKey: ["valuations-meta", season],
    queryFn: () => unwrap(() => api.GET("/api/valuations/meta", { params: { query: { season } } })),
    enabled,
  });
}
