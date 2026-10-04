import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MATCHUP, MATCHUP_UNDECIDED, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withMatchup = (body: object) => server.use(http.get(`${API}/api/matchup`, () => HttpResponse.json(body)));

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

const summary = () => screen.findByRole("region", { name: "對戰摘要" });

const rowTexts = (table: HTMLElement, index: number) =>
  within(within(table).getAllByRole("row")[index]).getAllByRole("cell").map((c) => c.textContent);

// 每個日期欄（跳過「球員」「Yahoo 位置」）是否淡化。
const dimmed = (cells: HTMLElement[]) => cells.slice(2).map((c) => c.classList.contains("opacity-50"));

// Rival 視角：對手與雙方預期勝類數對調。
const RIVAL = {
  ...MATCHUP, run: { ...MATCHUP.run, team: "Rival" }, opponent: "Chris", expected_wins: 4.6, opponent_expected_wins: 6.4,
};

describe("MatchupPage", () => {
  it("shows a skeleton, then the week, opponent, expected wins and run time", async () => {
    renderAt("/matchup");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const s = await summary();
    expect(screen.getByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(within(s).getByText("第 3 週（2026-11-02 – 2026-11-08）")).toBeInTheDocument();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    expect(within(s).getByText("6.4 : 4.6")).toBeInTheDocument();
    expect(within(s).getByText(`計算 ${new Date(MATCHUP.run.run_at).toLocaleString()}`)).toBeInTheDocument();
    expect(within(s).queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });

  it("warns when rosters have uncommitted changes", async () => {
    withMatchup({ ...MATCHUP, run: { ...MATCHUP.run, rosters_dirty: true } });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("名單檔有未 commit 的修改")).toBeInTheDocument();
  });

  it("playoff opponent undecided shows 季後賽對手未定 instead of the opponent", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("季後賽對手未定")).toBeInTheDocument();
    expect(within(s).queryByText(/對手 /)).not.toBeInTheDocument();
    expect(within(s).queryByText(/ : /)).not.toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/matchup`, () =>
      HttpResponse.json({ detail: "no matchup for season 2027; run nba-analysis matchup --season 2027" }, { status: 404 })));
    renderAt("/matchup");
    expect(await screen.findByRole("alert"))
      .toHaveTextContent("no matchup for season 2027; run nba-analysis matchup --season 2027");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/matchup`, () => HttpResponse.error()));
    renderAt("/matchup");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });

  it("defaults to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    renderAt("/matchup");
    await summary();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("Chris");
    expect(seen).toEqual([null]);
  });

  it("switching team writes ?team= and shows a skeleton, then that team's matchup", async () => {
    server.use(http.get(`${API}/api/matchup`, async ({ request }) => {
      if (teamParam(request) !== "Rival") return HttpResponse.json(MATCHUP);
      await delay(100);
      return HttpResponse.json(RIVAL);
    }));
    const user = userEvent.setup();
    const { router } = renderAt("/matchup");
    await summary();
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "Rival");
    expect(router.state.location.search).toBe("?team=Rival");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "對戰摘要" })).not.toBeInTheDocument();
    const s = await summary();
    expect(within(s).getByText("對手 Chris")).toBeInTheDocument();
    expect(within(s).getByText("4.6 : 6.4")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("Rival");
  });

  it("keeps the team from the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json({ ...MATCHUP, run: { ...MATCHUP.run, team: teamParam(request)! } });
    }));
    renderAt(`/matchup?team=${encodeURIComponent("IU 信徒")}`);
    await summary();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("an empty team param falls back to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    renderAt("/matchup?team=");
    await summary();
    expect(seen).toEqual([null]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    const user = userEvent.setup();
    renderAt("/matchup?team=Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await summary()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lists 11 categories with amounts, win rates and labels", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["類別", "我方目前", "我方預估", "對手目前", "對手預估", "勝率", "標籤"]);
    expect(within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(["FG%", "FT%", "3PTM", "3P%", "PTS", "REB", "AST", "ST", "BLK", "TO", "DD"]);
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "45.2%", "46.0%", "71.0%", ""]);
    expect(rowTexts(table, 2)).toEqual(["FT%", "—", "80.0%", "75.0%", "77.5%", "62.0%", "關鍵"]);
    expect(rowTexts(table, 5)).toEqual(["PTS", "312.0", "801.5", "280.0", "690.2", "93.0%", "穩贏"]);
    expect(rowTexts(table, 6)).toEqual(["REB", "120.0", "300.2", "150.0", "350.0", "5.0%", "必輸"]);
    expect(rowTexts(table, 10)).toEqual(["TO", "30.0", "75.2", "35.0", "80.1", "75.0%", ""]);
  });

  it("colors win rates like the moves page", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    const rate = (index: number) => within(within(table).getAllByRole("row")[index]).getAllByRole("cell")[5];
    expect(rate(5)).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" }); // PTS 0.93
    expect(rate(6)).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" }); // REB 0.05
  });

  it("undecided opponent shows dashes without colors", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "—", "—", "—", ""]);
    expect(within(within(table).getAllByRole("row")[1]).getAllByRole("cell")[5].style.backgroundColor).toBe("");
  });

  it("lists each day's slot with 板凳 for bench and blanks for no game", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "球員", "Yahoo 位置", "11/2（一）", "11/3（二）", "11/4（三）", "11/5（四）", "11/6（五）", "11/7（六）", "11/8（日）",
    ]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "PG,SG", "PG", "", "PG", "G", "", "板凳", ""]);
    expect(rowTexts(table, 2)).toEqual(["Nikola JokićDEN", "C", "C", "C", "", "C", "Util", "", ""]);
    expect(rowTexts(table, 3)).toEqual(["Hurt GuyLAL", "SG", "", "", "", "", "", "", ""]);
  });

  it("dims the days before recommended_from", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    const expected = [true, true, true, false, false, false, false];
    expect(dimmed(within(table).getAllByRole("columnheader"))).toEqual(expected);
    expect(dimmed(within(within(table).getAllByRole("row")[1]).getAllByRole("cell"))).toEqual(expected);
  });

  it("dims nothing without recommended_from", async () => {
    withMatchup({ ...MATCHUP, lineup: { ...MATCHUP.lineup, recommended_from: null } });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(dimmed(within(table).getAllByRole("columnheader"))).toEqual(Array<boolean>(7).fill(false));
  });

  it("shows all 14 days of a two-week period", async () => {
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10));
    withMatchup({
      ...MATCHUP,
      run: { ...MATCHUP.run, week: 7, week_start: days[0], week_end: days[13] },
      lineup: {
        days,
        players: [{ ...MATCHUP.lineup.players[0], slots: { "2026-11-30": "PG", "2026-12-13": "BN" } }],
        recommended_from: "2026-12-08",
      },
    });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("第 7 週（2026-11-30 – 2026-12-13）")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "每日先發" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers).toHaveLength(16);
    expect(headers[2]).toHaveTextContent("11/30（一）");
    expect(headers[15]).toHaveTextContent("12/13（日）");
    expect(dimmed(headers)).toEqual([...Array<boolean>(8).fill(true), ...Array<boolean>(6).fill(false)]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "PG,SG", "PG", ...Array<string>(12).fill(""), "板凳"]);
  });

  it("clicking a player name opens the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
  });

  it("names are plain text until the valuation meta has loaded", async () => {
    server.use(http.get(`${API}/api/valuations/meta`, async () => {
      await delay(100);
      return HttpResponse.json(VALUATIONS.meta);
    }));
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Guard Guy" })).toBeInTheDocument();
  });

  it("switching team closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    await screen.findByRole("dialog");
    await user.selectOptions(screen.getByRole("combobox", { name: "隊伍" }), "Rival");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("lists streaming suggestions with the weekly add limit", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "Streaming 建議" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["簽", "丟", "剩餘場數", "ΔE", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Free Agent", "999", "3", "+0.42", "BLK", "TO"]);
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Free Agent" })).toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("empty streams show 沒有建議 and keep the add limit note", async () => {
    withMatchup({ ...MATCHUP, streams: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有建議")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Streaming 建議" })).not.toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("lists this week's pairs with both expected wins", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["對戰", "預期勝類數"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "6.4 : 4.6"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "5.9 : 5.1"]);
  });

  it("playoff opponent undecided still shows the lineup and the pairs as returned", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("季後賽對手未定")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "類別" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "每日先發" })).toBeInTheDocument();
    expect(screen.getByText("沒有建議")).toBeInTheDocument();
    const pairs = screen.getByRole("table", { name: "本週對戰總覽" });
    expect(within(pairs).getAllByRole("row")).toHaveLength(2);
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "5.9 : 5.1"]);
  });

  it("empty pairs show 沒有已確定的對戰", async () => {
    withMatchup({ ...MATCHUP_UNDECIDED, pairs: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有已確定的對戰")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "本週對戰總覽" })).not.toBeInTheDocument();
  });
});
