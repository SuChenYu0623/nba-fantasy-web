import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Moves = components["schemas"]["Moves"];
export type PlayerRef = components["schemas"]["PlayerRef"];
export type TradeMove = components["schemas"]["TradeMove"];

/** team 省略時 API 回我的隊（my_team）。 */
export function useMoves(team?: string) {
  return useQuery<Moves, ApiError>({
    queryKey: ["moves", team ?? null],
    queryFn: () => unwrap(() => api.GET("/api/moves", { params: { query: { team } } })),
  });
}
