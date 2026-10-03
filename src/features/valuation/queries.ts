import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type ValuationList = components["schemas"]["ValuationList"];
export type Valuation = components["schemas"]["PlayerValuation"];
export type View = ValuationList["meta"]["view"];
export type PlayerDetail = components["schemas"]["PlayerDetail"];

export function useValuations(view?: View) {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations", view ?? null],
    queryFn: () => unwrap(() => api.GET("/api/valuations", { params: { query: { view } } })),
  });
}

export function usePlayerDetail(playerId: string | null, season: number | undefined) {
  return useQuery<PlayerDetail, ApiError>({
    queryKey: ["valuation", season, playerId],
    queryFn: () =>
      unwrap(() => api.GET("/api/valuations/{player_id}", { params: { path: { player_id: playerId! }, query: { season } } })),
    enabled: playerId !== null && season !== undefined,
  });
}
