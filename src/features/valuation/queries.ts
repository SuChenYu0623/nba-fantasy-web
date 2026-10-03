import { useQuery } from "@tanstack/react-query";
import { API_BASE_URL, api } from "@/api/client";
import type { components } from "@/api/schema";

export type ValuationList = components["schemas"]["ValuationList"];
export type Valuation = components["schemas"]["PlayerValuation"];
export type PlayerDetail = components["schemas"]["PlayerDetail"];

export class ApiError extends Error {}

async function unwrap<T>(request: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  if (!API_BASE_URL) throw new ApiError("VITE_API_BASE_URL 未設定，請 cp .env.example .env");
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await request();
  } catch {
    throw new ApiError(`無法連線到 API（${API_BASE_URL}）`);
  }
  if (result.data === undefined) {
    const detail = (result.error as { detail?: unknown } | undefined)?.detail;
    throw new ApiError(typeof detail === "string" ? detail : `API 錯誤（HTTP ${result.response.status}）`);
  }
  return result.data;
}

export function useValuations() {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations"],
    queryFn: () => unwrap(() => api.GET("/api/valuations")),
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
