import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { TEAMS } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useTeams } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("teams queries", () => {
  it("loads the league teams", async () => {
    const { result } = renderHook(() => useTeams(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(TEAMS);
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 })));
    const { result } = renderHook(() => useTeams(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("no league rosters; run nba-analysis moves --season <season>");
  });
});
