import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import type { Moves } from "./queries";
import { MOVES, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, withInseason } from "@/test/server";

const withRun = (run: Partial<typeof MOVES.run>) =>
  server.use(http.get(`${API}/api/moves`, () => HttpResponse.json({ ...MOVES, run: { ...MOVES.run, ...run } })));

const withTrades = (trades: Partial<Moves["trades"]>) =>
  server.use(http.get(`${API}/api/moves`, () =>
    HttpResponse.json({ ...MOVES, trades: { ...MOVES.trades, ...trades } })));

const OUT = { status: "OUT", return_date: "2026-11-09" };
const GTD = { status: "GTD", return_date: "2026-11-02" };

const withMovesBody = (body: Partial<Moves>) =>
  server.use(http.get(`${API}/api/moves`, () => HttpResponse.json({ ...MOVES, ...body })));

const rowTexts = (table: HTMLElement, index: number) =>
  within(within(table).getAllByRole("row")[index]).getAllByRole("cell").map((c) => c.textContent);

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

describe("MovesPage", () => {
  it("shows a skeleton, then the source, k and expected wins", async () => {
    renderAt("/moves");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    expect(await screen.findByText(/B 季中快照 2026-11-03/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "交易建議" })).toBeInTheDocument();
    expect(screen.getByText(/k = 1\.5/)).toBeInTheDocument();
    const team = screen.getByRole("region", { name: "Chris戰力" });
    expect(within(team).getByText("6.25")).toBeInTheDocument();
    expect(within(team).getByText(/\/ 11/)).toBeInTheDocument();
    expect(within(team).getByText("85.0%")).toBeInTheDocument();
  });

  it("colors category win rates around 0.5", async () => {
    renderAt("/moves");
    const team = await screen.findByRole("region", { name: "Chris戰力" });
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

  it("lists waiver suggestions in API order with dash for null categories", async () => {
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "Waiver 建議" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["撿", "丟", "ΔE", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "Free Agent", "+0.31", "BLK", "—"]);
  });

  it("shows the injury label on the waiver add only, not on drop", async () => {
    const w = MOVES.waiver[0];
    withMovesBody({ waiver: [{ ...w, add: { ...w.add, injury: OUT }, drop: { ...w.drop, injury: OUT } }] });
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "Waiver 建議" });
    expect(rowTexts(table, 1).slice(0, 2)).toEqual(["Guard GuyBOSOUT・11/9", "Free Agent"]);
    expect(within(table).getAllByText("OUT・11/9")).toHaveLength(1);
  });

  it("shows injury labels on trade get and fill, not on give or drop", async () => {
    const t = MOVES.trades.win_win[0];
    const [jok, unknown] = t.get;
    withTrades({
      win_win: [{
        ...t,
        give: [{ ...t.give[0], injury: OUT }],
        get: [{ ...jok, injury: GTD }, unknown],
        fill: { ...jok, injury: OUT },
        drop: { ...t.drop!, injury: OUT },
      }],
    });
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "交易建議（雙贏）" });
    const cells = rowTexts(table, 1);
    expect(cells[1]).toBe("Guard GuyBOS");
    expect(cells[2]).toBe("Nikola JokićDENGTD・11/2999");
    expect(cells[3]).toBe("Nikola JokićDENOUT・11/9");
    expect(cells[4]).toBe("Free Agent");
    expect(within(table).getAllByText(/GTD・/)).toHaveLength(1);
  });

  it("shows win-win trades with the opponent delta column", async () => {
    renderAt("/moves");
    expect(await screen.findByRole("tab", { name: "雙贏" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "接近等值（≤ +$5）" })).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByRole("tab", { name: "全部" })).not.toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "交易建議（雙贏）" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"]);
    expect(rowTexts(table, 1))
      .toEqual(["Rival", "Guard GuyBOS", "Nikola JokićDEN999", "—", "Free Agent", "+0.42", "+0.15", "AST", "TO", "+$8"]);
    // opp_delta 為 0 顯示 0.00，不是「—」
    expect(rowTexts(table, 2))
      .toEqual(["Bench Mob", "Free Agent", "Guard GuyBOS", "—", "—", "+0.20", "0.00", "BLK", "—", "+$1"]);
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Nikola Jokić" })).toBeInTheDocument();
  });

  it("switches to the near-even tab", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await screen.findByRole("table", { name: "交易建議（雙贏）" });
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    const table = await screen.findByRole("table", { name: "交易建議（接近等值）" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"]);
    // 負值照常顯示；null 顯示「—」
    expect(rowTexts(table, 1))
      .toEqual(["Bench Mob", "Free Agent", "Guard GuyBOS", "Nikola JokićDEN", "—", "+0.05", "-0.08", "—", "—", "+$3"]);
    expect(rowTexts(table, 2))
      .toEqual(["Rival", "Guard GuyBOS", "Free Agent", "—", "—", "+0.03", "—", "—", "—", "-$1"]);
    expect(screen.queryByRole("table", { name: "交易建議（雙贏）" })).not.toBeInTheDocument();
  });

  it("legacy run without win-win trades still shows the near-even table", async () => {
    withTrades({
      win_win: [],
      near_even: MOVES.trades.near_even.map((t) => ({ ...t, opp_delta: null })),
    });
    const user = userEvent.setup();
    renderAt("/moves");
    expect(await screen.findByText("沒有雙贏的交易")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "交易建議（雙贏）" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    const table = await screen.findByRole("table", { name: "交易建議（接近等值）" });
    expect(rowTexts(table, 1).slice(5, 7)).toEqual(["+0.05", "—"]);
    expect(rowTexts(table, 2).slice(5, 7)).toEqual(["+0.03", "—"]);
    expect(screen.queryByText("沒有雙贏的交易")).not.toBeInTheDocument();
  });

  it("lists players without projections", async () => {
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "找不到預測的球員" });
    expect(rowTexts(table, 1)).toEqual(["999", "Rival"]);
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
  });

  it("empty run shows no-suggestion messages", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ ...MOVES, waiver: [], trades: { win_win: [], near_even: [] }, missing: [] })));
    renderAt("/moves");
    expect(await screen.findByText("沒有雙贏的交易")).toBeInTheDocument();
    expect(screen.getAllByText("沒有建議")).toHaveLength(1); // waiver
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("找不到預測的球員")).not.toBeInTheDocument();
  });

  it("empty near-even keeps the original text", async () => {
    withTrades({ near_even: [] });
    const user = userEvent.setup();
    renderAt("/moves");
    await screen.findByRole("table", { name: "交易建議（雙贏）" });
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    expect(await screen.findByText("沒有建議", { selector: "p" })).toBeInTheDocument();
    expect(screen.queryByText("沒有雙贏的交易")).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "交易建議（接近等值）" })).not.toBeInTheDocument();
  });

  it("names are plain text until the valuation meta has loaded", async () => {
    server.use(http.get(`${API}/api/valuations/meta`, async () => {
      await delay(100);
      return HttpResponse.json(VALUATIONS.meta);
    }));
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "Waiver 建議" });
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Guard Guy" })).toBeInTheDocument();
  });

  it("names stay plain text when the valuation meta fails", async () => {
    let hit: () => void;
    const requested = new Promise<void>((resolve) => { hit = resolve; });
    server.use(http.get(`${API}/api/valuations/meta`, () => {
      hit();
      return HttpResponse.json({ detail: "boom" }, { status: 500 });
    }));
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "Waiver 建議" });
    await requested;
    await delay(50);
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
  });

  it("clicking a player name opens the preseason drawer without a trend", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await user.click((await screen.findAllByRole("button", { name: "Nikola Jokić" }))[0]);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: /Nikola Jokić/ })).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
  });

  it("switching team closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await user.click((await screen.findAllByRole("button", { name: "Nikola Jokić" }))[0]);
    await screen.findByRole("dialog");
    await user.selectOptions(screen.getByRole("combobox", { name: "隊伍" }), "Rival");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("drawer from the moves page is in-season when a snapshot exists", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/moves");
    await user.click((await screen.findAllByRole("button", { name: "Nikola Jokić" }))[0]);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
  });

  it("defaults to my team and marks it in the team select", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MOVES);
    }));
    renderAt("/moves");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Chris戰力" })).toBeInTheDocument();
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("Chris");
    expect(within(select).getAllByRole("option").map((o) => o.textContent))
      .toEqual(["選擇隊伍", "Chris（我）", "Rival", "IU 信徒"]);
    expect(seen).toEqual([null]);
  });

  it("switching team writes ?team= and shows that team's moves", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/moves");
    await screen.findByRole("region", { name: "Chris戰力" });
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "Rival");
    expect(await screen.findByRole("region", { name: "Rival戰力" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?team=Rival");
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("Rival");
  });

  it("keeps the team from the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json({ ...MOVES, run: { ...MOVES.run, team: teamParam(request)! } });
    }));
    renderAt(`/moves?team=${encodeURIComponent("IU 信徒")}`);
    expect(await screen.findByRole("region", { name: "IU 信徒戰力" })).toBeInTheDocument();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("an empty team param falls back to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MOVES);
    }));
    renderAt("/moves?team=");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(seen).toEqual([null]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    server.use(http.get(`${API}/api/moves`, ({ request }) =>
      teamParam(request) === "Nobody"
        ? HttpResponse.json({ detail: "team Nobody not found" }, { status: 404 })
        : HttpResponse.json(MOVES)));
    const user = userEvent.setup();
    renderAt("/moves?team=Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("hides the team select when the team list fails", async () => {
    let hit: () => void;
    const requested = new Promise<void>((resolve) => { hit = resolve; });
    server.use(http.get(`${API}/api/teams`, () => {
      hit();
      return HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 });
    }));
    renderAt("/moves");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    await requested;
    await delay(50);
    expect(screen.queryByRole("combobox", { name: "隊伍" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
