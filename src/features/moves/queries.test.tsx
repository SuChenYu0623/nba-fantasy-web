import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { MOVES } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useMoves } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("moves queries", () => {
  it("loads the latest moves", async () => {
    const { result } = renderHook(() => useMoves(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.trades.win_win[0].team).toBe("Rival");
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ detail: "no moves for season 2027; run nba-analysis moves --season 2027" }, { status: 404 })));
    const { result } = renderHook(() => useMoves(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("no moves for season 2027; run nba-analysis moves --season 2027");
  });

  it("passes the team to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(new URL(request.url).searchParams.get("team"));
      return HttpResponse.json(MOVES);
    }));
    const { result } = renderHook(() => useMoves("Rival"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(seen).toEqual(["Rival"]);
  });
});
