import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { MATCHUP } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useMatchup } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

describe("matchup queries", () => {
  it("loads my team's matchup without a team param", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    const { result } = renderHook(() => useMatchup(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(MATCHUP);
    expect(seen).toEqual([null]);
  });

  it("passes the team name to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    const { result } = renderHook(() => useMatchup("IU 信徒"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("default handler echoes the team and 404s unknown teams", async () => {
    const { result } = renderHook(() => useMatchup("IU 信徒"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.run.team).toBe("IU 信徒");
    const { result: unknown } = renderHook(() => useMatchup("Nobody"), { wrapper });
    await waitFor(() => expect(unknown.current.isError).toBe(true));
    expect(unknown.current.error?.message).toBe("team Nobody not found");
  });
});
