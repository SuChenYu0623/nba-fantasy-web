import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MOVES } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withRun = (run: Partial<typeof MOVES.run>) =>
  server.use(http.get(`${API}/api/moves`, () => HttpResponse.json({ ...MOVES, run: { ...MOVES.run, ...run } })));

describe("MovesPage", () => {
  it("shows a skeleton, then the source, k and expected wins", async () => {
    renderAt("/moves");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    expect(await screen.findByText(/B 季中快照 2026-11-03/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "交易建議" })).toBeInTheDocument();
    expect(screen.getByText(/k = 1\.5/)).toBeInTheDocument();
    const team = screen.getByRole("region", { name: "我隊戰力" });
    expect(within(team).getByText("6.25")).toBeInTheDocument();
    expect(within(team).getByText(/\/ 11/)).toBeInTheDocument();
    expect(within(team).getByText("85.0%")).toBeInTheDocument();
  });

  it("colors category win rates around 0.5", async () => {
    renderAt("/moves");
    const team = await screen.findByRole("region", { name: "我隊戰力" });
    const tile = (label: string) => within(team).getByText(label).closest("div")!;
    expect(tile("REB")).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" });
    expect(tile("TO")).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" });
    expect(tile("3P%").style.backgroundColor).toBe("transparent");
  });

  it("shows no warnings for a fresh, clean run", async () => {
    renderAt("/moves");
    await screen.findByText(/B 季中快照 2026-11-03/);
    expect(screen.queryByText("建議可能過時")).not.toBeInTheDocument();
    expect(screen.queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });

  it("warns when the run is older than two days", async () => {
    withRun({ run_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() });
    renderAt("/moves");
    expect(await screen.findByText("建議可能過時")).toBeInTheDocument();
  });

  it("warns when rosters have uncommitted changes", async () => {
    withRun({ rosters_dirty: true });
    renderAt("/moves");
    expect(await screen.findByText("名單檔有未 commit 的修改")).toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ detail: "no moves found; run nba-analysis moves --season <season>" }, { status: 404 })));
    renderAt("/moves");
    expect(await screen.findByRole("alert")).toHaveTextContent("no moves found; run nba-analysis moves --season <season>");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/moves`, () => HttpResponse.error()));
    renderAt("/moves");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });
});
