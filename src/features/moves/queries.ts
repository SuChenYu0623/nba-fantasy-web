import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Moves = components["schemas"]["Moves"];
export type PlayerRef = components["schemas"]["PlayerRef"];
export type TradeMove = components["schemas"]["TradeMove"];

export function useMoves() {
  return useQuery<Moves, ApiError>({
    queryKey: ["moves"],
    queryFn: () => unwrap(() => api.GET("/api/moves")),
  });
}
