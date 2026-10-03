import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { VALUATIONS } from "@/test/fixtures";
import { API, server, viewOf } from "@/test/server";
import { usePlayerDetail, usePlayerHistory, useValuationMeta, useValuations } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("queries", () => {
  it("loads valuations", async () => {
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.players).toHaveLength(3);
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/valuations`, () =>
      HttpResponse.json({ detail: "season 2028 has no valuations; run nba-analysis value --season 2028" }, { status: 404 })));
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("season 2028 has no valuations; run nba-analysis value --season 2028");
  });

  it("reports a connection message when the API is unreachable", async () => {
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.error()));
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(`無法連線到 API（${API}）`);
  });

  it("asks for .env when VITE_API_BASE_URL is unset", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    vi.resetModules();
    const { useValuations: useUnconfigured } = await import("./queries");
    vi.unstubAllEnvs();
    const { result } = renderHook(() => useUnconfigured(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("VITE_API_BASE_URL 未設定，請 cp .env.example .env");
  });

  it("does not fetch a detail without a player", () => {
    const { result } = renderHook(() => usePlayerDetail(null, 2027), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("loads a player detail", async () => {
    const { result } = renderHook(() => usePlayerDetail("jok", 2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.projection.per_game.pts).toBe(27.1);
  });

  it("passes the view to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json({ detail: "x" }, { status: 404 });
    }));
    const { result } = renderHook(() => useValuations("preseason"), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(seen).toEqual(["preseason"]);
  });

  it("loads a player's value history", async () => {
    server.use(http.get(`${API}/api/valuations/:playerId/history`, () =>
      HttpResponse.json([{ as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 }])));
    const { result } = renderHook(() => usePlayerHistory("jok", 2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 }]);
  });

  it("loads the default-view meta for a season", async () => {
    const { result } = renderHook(() => useValuationMeta(2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.view).toBe("preseason");
  });

  it("does not fetch meta without a season", () => {
    const { result } = renderHook(() => useValuationMeta(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("loads the latest season's meta when enabled without a season", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations/meta`, ({ request }) => {
      seen.push(new URL(request.url).searchParams.get("season"));
      return HttpResponse.json({ ...VALUATIONS.meta });
    }));
    const { result } = renderHook(() => useValuationMeta(undefined, true), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.season).toBe(2027);
    expect(seen).toEqual([null]);
  });
});
