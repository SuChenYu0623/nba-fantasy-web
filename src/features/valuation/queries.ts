import { useQuery } from "@tanstack/react-query";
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
