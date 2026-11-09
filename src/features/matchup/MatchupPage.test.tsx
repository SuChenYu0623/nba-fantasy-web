import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { formatWinChange, formatWinProb } from "./format";
import { MATCHUP, MATCHUP_UNAVAILABLE, MATCHUP_UNDECIDED, SWAPS, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withMatchup = (body: object) => server.use(http.get(`${API}/api/matchup`, () => HttpResponse.json(body)));

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

const summary = () => screen.findByRole("region", { name: "對戰摘要" });

// 三組計數那一行：數字在各自的 span，以開頭文字找到 <p>，再比對整行文字。
const groupsLine = (s: HTMLElement) => within(s).getByText(/^領先/);

const rowTexts = (table: HTMLElement, index: number) =>
  within(within(table).getAllByRole("row")[index]).getAllByRole("cell").map((c) => c.textContent);

// 每個日期欄（跳過「球員」「Yahoo 位置」）是否淡化。
const dimmed = (cells: HTMLElement[]) => cells.slice(2).map((c) => c.classList.contains("opacity-50"));

// Rival 視角：對手與雙方本週勝率對調；分組取 Rival 自己的類別（API 計算），不是 Chris 的反面。
const RIVAL = {
  ...MATCHUP, run: { ...MATCHUP.run, team: "Rival" }, opponent: "Chris", win_prob: 0.43, opponent_win_prob: 0.57,
  groups: { leading: 2, tossup: 4, trailing: 5 },
};

describe("MatchupPage", () => {
  it("shows a skeleton, then the week, opponent, win probability and run time", async () => {
    renderAt("/matchup");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const s = await summary();
    expect(screen.getByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(within(s).getByText("第 3 週（2026-11-02 – 2026-11-08）")).toBeInTheDocument();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    expect(within(s).getByText("本週勝率 57%")).toHaveClass("text-green-600");
    const g = groupsLine(s);
    expect(g).toHaveTextContent(/^領先 5 類 · 拉鋸 4 類 · 落後 2 類$/);
    expect(within(g).getByText("5")).toHaveClass("text-green-600");
    expect(within(g).getByText("4")).toHaveClass("text-muted-foreground");
    expect(within(g).getByText("2")).toHaveClass("text-red-600");
    expect(within(s).queryByText(/預期勝類數/)).not.toBeInTheDocument();
    expect(within(s).getByText(`計算 ${new Date(MATCHUP.run.run_at).toLocaleString()}`)).toBeInTheDocument();
    expect(within(s).queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });

  it("warns when rosters have uncommitted changes", async () => {
    withMatchup({ ...MATCHUP, run: { ...MATCHUP.run, rosters_dirty: true } });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("名單檔有未 commit 的修改")).toBeInTheDocument();
  });

  it("a win probability below 50 percent is red", async () => {
    withMatchup({ ...MATCHUP, win_prob: 0.43, opponent_win_prob: 0.57 });
    renderAt("/matchup");
    expect(within(await summary()).getByText("本週勝率 43%")).toHaveClass("text-red-600");
  });

  it.each([0.5, 0.504, 0.496])("a win probability shown as 50 percent is uncolored (%s)", async (p) => {
    withMatchup({ ...MATCHUP, win_prob: p, opponent_win_prob: 1 - p });
    renderAt("/matchup");
    const el = within(await summary()).getByText("本週勝率 50%");
    expect(el).not.toHaveClass("text-green-600");
    expect(el).not.toHaveClass("text-red-600");
  });

  it("an opponent without a win probability shows 本週勝率 —", async () => {
    // 分析端以新版重跑前的 run：有對手但 win_prob 為 null；API 此時 pairs 全空。
    withMatchup({ ...MATCHUP, win_prob: null, opponent_win_prob: null, pairs: [] });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    const el = within(s).getByText("本週勝率 —");
    expect(el).not.toHaveClass("text-green-600");
    expect(el).not.toHaveClass("text-red-600");
    expect(groupsLine(s)).toHaveTextContent(/^領先 5 類 · 拉鋸 4 類 · 落後 2 類$/); // groups 與 win_prob 無關，照常顯示
    expect(screen.getByText("沒有已確定的對戰")).toBeInTheDocument();
  });

  it("playoff opponent undecided shows 季後賽對手未定 instead of the opponent", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("季後賽對手未定")).toBeInTheDocument();
    expect(within(s).queryByText(/對手 /)).not.toBeInTheDocument();
    expect(within(s).queryByText(/本週勝率/)).not.toBeInTheDocument();
    expect(within(s).queryByText(/^領先/)).not.toBeInTheDocument();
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
    expect(within(s).getByText("本週勝率 43%")).toHaveClass("text-red-600");
    expect(groupsLine(s)).toHaveTextContent(/^領先 2 類 · 拉鋸 4 類 · 落後 5 類$/);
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

  it("no advice today shows the reason instead of the win probability", async () => {
    withMatchup(MATCHUP_UNAVAILABLE);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    expect(within(s).getByText("今日無建議")).toBeInTheDocument();
    expect(within(s).getByText("Yahoo 對戰比分抓取失敗：需要人工登入")).toBeInTheDocument();
    expect(within(s).queryByText(/本週勝率/)).toBeNull();
    expect(within(s).queryByText(/^領先/)).toBeNull();
  });

  it("no advice today hides the advice sections", async () => {
    const swaps: string[] = [];
    server.use(http.get(`${API}/api/matchup/swaps`, ({ request }) => {
      swaps.push(request.url);
      return HttpResponse.json({ detail: "unexpected" }, { status: 500 });
    }));
    withMatchup(MATCHUP_UNAVAILABLE);
    renderAt("/matchup");
    expect(await screen.findByRole("heading", { name: "本週對戰總覽" })).toBeInTheDocument();
    for (const title of ["類別", "每日先發", "Streaming 建議", "換人試算"]) {
      expect(screen.queryByRole("heading", { name: title })).toBeNull();
    }
    expect(swaps).toEqual([]);
  });

  it("switching from a no-advice team to another team shows the sections again", async () => {
    // 「IU 信徒」是隊伍選單 fixture 中、不在這組對戰的隊。
    const other = { ...MATCHUP, run: { ...MATCHUP.run, team: "IU 信徒" }, opponent: "Bench Mob" };
    server.use(http.get(`${API}/api/matchup`, ({ request }) =>
      HttpResponse.json(teamParam(request) === "IU 信徒" ? other : MATCHUP_UNAVAILABLE)));
    const user = userEvent.setup();
    renderAt("/matchup");
    await screen.findByText("今日無建議");
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "IU 信徒");
    expect(await screen.findByRole("heading", { name: "每日先發" })).toBeInTheDocument();
    expect(screen.queryByText("今日無建議")).toBeNull();
  });

  it("lists 11 categories with amounts, win rates and labels", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["類別", "我方目前", "我方預估", "對手目前", "對手預估", "勝率", "標籤"]);
    expect(within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(["FG%", "FT%", "3PTM", "3P%", "PTS", "REB", "AST", "ST", "BLK", "TO", "DD"]);
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "45.2%", "46.0%", "71.0%", "領先"]);
    expect(rowTexts(table, 2)).toEqual(["FT%", "—", "80.0%", "75.0%", "77.5%", "52.0%", "拉鋸"]);
    expect(rowTexts(table, 5)).toEqual(["PTS", "312.0", "801.5", "280.0", "690.2", "93.0%", "領先"]);
    expect(rowTexts(table, 6)).toEqual(["REB", "120.0", "300.2", "150.0", "350.0", "5.0%", "落後"]);
    expect(rowTexts(table, 10)).toEqual(["TO", "30.0", "75.2", "35.0", "80.1", "75.0%", "領先"]);
    expect(within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[6].textContent))
      .toEqual(["領先", "拉鋸", "拉鋸", "拉鋸", "領先", "落後", "拉鋸", "領先", "落後", "領先", "領先"]);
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

  it("a bench suggestion shows 建議坐板凳 with the win change under 板凳", async () => {
    const [guard, ...rest] = MATCHUP.lineup.players;
    withMatchup({ ...MATCHUP, lineup: { ...MATCHUP.lineup,
      players: [{ ...guard, bench_gain: { "2026-11-07": 0.014 } }, ...rest] } });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(rowTexts(table, 1)[7]).toBe("板凳建議坐板凳 +1.4%");
    expect(within(table).getByText("建議坐板凳 +1.4%")).toHaveClass("text-green-600");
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
      .toEqual(["簽", "丟", "剩餘場數", "本週勝率", "改善最多", "變差最多", "試算"]);
    expect(rowTexts(table, 1)).toEqual(["Free Agent", "999", "3", "+3.2%", "BLK", "TO", "試算"]);
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Free Agent" })).toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("shows the injury label on the stream add only, not on drop or in the lineup", async () => {
    const out = { status: "OUT", return_date: "2026-11-09" };
    const [stream] = MATCHUP.streams;
    withMatchup({
      ...MATCHUP,
      lineup: {
        ...MATCHUP.lineup,
        players: MATCHUP.lineup.players.map((p) => ({ ...p, player: { ...p.player, injury: out } })),
      },
      streams: [{ ...stream, add: { ...stream.add, injury: out }, drop: { ...stream.drop, injury: out } }],
    });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "Streaming 建議" });
    expect(rowTexts(table, 1).slice(0, 2)).toEqual(["Free AgentOUT・11/9", "999"]);
    expect(screen.getAllByText("OUT・11/9")).toHaveLength(1);
  });

  it("empty streams show 沒有建議 and keep the add limit note", async () => {
    withMatchup({ ...MATCHUP, streams: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有建議")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Streaming 建議" })).not.toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("lists this week's pairs with both win probabilities and the higher side bold", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對戰", "領先 / 拉鋸 / 落後", "本週勝率"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "5 / 4 / 2", "57% : 43%"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "3 / 3 / 5", "38% : 62%"]);
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]).getByText("57%")).toHaveClass("font-semibold");
    expect(within(rows[1]).getByText("43%")).not.toHaveClass("font-semibold");
    expect(within(rows[2]).getByText("62%")).toHaveClass("font-semibold");
    expect(within(rows[2]).getByText("38%")).not.toHaveClass("font-semibold");
  });

  it("pairs round from team_a's side and bold neither side at 50 percent", async () => {
    withMatchup({
      ...MATCHUP,
      pairs: [
        { ...MATCHUP.pairs[0], win_prob_a: 0.5, win_prob_b: 0.5 },
        { ...MATCHUP.pairs[1], win_prob_a: 0.504, win_prob_b: 0.496 },
        { team_a: "Zeta", team_b: "Alpha", win_prob_a: 0.125, win_prob_b: 0.875,
          groups_a: { leading: 1, tossup: 2, trailing: 8 } },
      ],
    });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    const last = (index: number) => rowTexts(table, index).at(-1);
    expect([last(1), last(2), last(3)]).toEqual(["50% : 50%", "50% : 50%", "13% : 87%"]);
    for (const el of within(table).getAllByText("50%")) expect(el).not.toHaveClass("font-semibold");
    expect(within(table).getByText("87%")).toHaveClass("font-semibold");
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
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "3 / 3 / 5", "38% : 62%"]);
  });

  it("empty pairs show 沒有已確定的對戰", async () => {
    withMatchup({ ...MATCHUP_UNDECIDED, pairs: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有已確定的對戰")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "本週對戰總覽" })).not.toBeInTheDocument();
  });
});

describe("swap panel", () => {
  // 記錄 swaps 的呼叫（完整 URL 的 query），回應預設為 SWAPS。
  const recordSwaps = (respond: () => Response = () => HttpResponse.json(SWAPS)) => {
    const calls: URL[] = [];
    server.use(http.get(`${API}/api/matchup/swaps`, ({ request }) => {
      calls.push(new URL(request.url));
      return respond();
    }));
    return calls;
  };

  const dropSelect = () => screen.findByRole("combobox", { name: "丟掉" });
  const addSelect = () => screen.getByRole("combobox", { name: "簽入" });
  const optionTexts = (select: HTMLElement) => within(select).getAllByRole("option").map((o) => o.textContent);
  const compareTable = () => screen.findByRole("table", { name: "換人試算對照" });

  const [fa, other] = SWAPS.options;
  const faText = `Free Agent OUT・11/9 ${formatWinChange(fa.delta)}`;
  const otherText = `Other Agent（MIA） ${formatWinChange(other.delta)}`;

  const pickSwap = async (user: ReturnType<typeof userEvent.setup>, add = "fa") => {
    await user.selectOptions(await dropSelect(), "guard");
    await waitFor(() => expect(addSelect()).toBeEnabled());
    await user.selectOptions(addSelect(), add);
  };

  it("lists non-IL players and fetches only after choosing a drop", async () => {
    const calls = recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    const drop = await dropSelect();
    expect(addSelect()).toBeDisabled();
    expect(calls).toHaveLength(0);
    await user.selectOptions(drop, "guard");
    await waitFor(() => expect(addSelect()).toBeEnabled());
    expect(calls).toHaveLength(1);
    expect(calls[0].searchParams.get("drop")).toBe("guard");
    expect(calls[0].searchParams.get("team")).toBe("Chris");
  });

  it("drop select excludes IL players", async () => {
    recordSwaps();
    renderAt("/matchup");
    expect(optionTexts(await dropSelect())).toEqual(["選擇要丟掉的球員", "Guard Guy", "Nikola Jokić"]);
  });

  it("orders add options as returned and shows the delta", async () => {
    recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    await user.selectOptions(await dropSelect(), "guard");
    await waitFor(() => expect(addSelect()).toBeEnabled());
    expect(optionTexts(addSelect())).toEqual(["選擇要簽入的球員", faText, otherText]);
  });

  it("shows the comparison table after choosing an add", async () => {
    recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    await pickSwap(user);
    const table = await compareTable();
    const rows = within(table).getAllByRole("row");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["類別", "原本勝率", "換後勝率", "變化"]);
    expect(rows).toHaveLength(1 + 11 + 1);
    expect(rowTexts(table, 1)).toEqual([
      "FG%", formatWinProb(SWAPS.baseline.categories[0].win_prob),
      formatWinProb(fa.categories[0].win_prob), formatWinChange(fa.categories[0].delta),
    ]);
    expect(rowTexts(table, 12)).toEqual([
      "本週勝率", formatWinProb(SWAPS.baseline.win_prob), formatWinProb(fa.win_prob), formatWinChange(fa.delta),
    ]);
    expect(screen.getByText(/變化為跟不換人相比/)).toBeInTheDocument();
  });

  it("changing the add does not refetch", async () => {
    const calls = recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    await pickSwap(user);
    await user.selectOptions(addSelect(), "fa2");
    const table = await compareTable();
    expect(calls).toHaveLength(1);
    expect(rowTexts(table, 12)).toEqual([
      "本週勝率", formatWinProb(SWAPS.baseline.win_prob), formatWinProb(other.win_prob), formatWinChange(other.delta),
    ]);
  });

  it("clear resets the panel", async () => {
    recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    await pickSwap(user);
    await compareTable();
    await user.click(screen.getByRole("button", { name: "清除" }));
    expect(await dropSelect()).toHaveValue("");
    expect(addSelect()).toHaveValue("");
    expect(screen.queryByRole("table", { name: "換人試算對照" })).not.toBeInTheDocument();
  });

  const withStream = () => {
    const [stream] = MATCHUP.streams;
    withMatchup({ ...MATCHUP, streams: [{ ...stream, drop: SWAPS.drop }] });
  };

  it("try button fills both selects", async () => {
    recordSwaps();
    withStream();
    const user = userEvent.setup();
    renderAt("/matchup");
    const streams = await screen.findByRole("table", { name: "Streaming 建議" });
    await user.click(within(streams).getByRole("button", { name: "試算" }));
    expect(await compareTable()).toBeInTheDocument();
    expect(await dropSelect()).toHaveValue("guard");
    expect(addSelect()).toHaveValue("fa");
  });

  it("try button with a drop outside the non-IL players leaves the panel unchanged", async () => {
    recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    const streams = await screen.findByRole("table", { name: "Streaming 建議" });
    await user.click(within(streams).getByRole("button", { name: "試算" }));
    expect(await dropSelect()).toHaveValue("");
    expect(addSelect()).toHaveValue("");
  });

  it("try button with add missing from options leaves add unselected", async () => {
    recordSwaps(() => HttpResponse.json({ ...SWAPS, options: [SWAPS.options[1]] }));
    withStream();
    const user = userEvent.setup();
    renderAt("/matchup");
    const streams = await screen.findByRole("table", { name: "Streaming 建議" });
    await user.click(within(streams).getByRole("button", { name: "試算" }));
    await waitFor(() => expect(addSelect()).toBeEnabled());
    expect(await dropSelect()).toHaveValue("guard");
    expect(addSelect()).toHaveValue("");
    expect(screen.queryByRole("table", { name: "換人試算對照" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("switching team clears the swap", async () => {
    recordSwaps();
    const user = userEvent.setup();
    renderAt("/matchup");
    await pickSwap(user);
    await compareTable();
    await user.selectOptions(screen.getByRole("combobox", { name: "隊伍" }), "Rival");
    await waitFor(() => expect(screen.queryByRole("table", { name: "換人試算對照" })).not.toBeInTheDocument());
    expect(await dropSelect()).toHaveValue("");
    expect(addSelect()).toHaveValue("");
  });

  it("a refetch that turns into no advice clears the swap", async () => {
    const calls = recordSwaps();
    let body: object = MATCHUP;
    server.use(http.get(`${API}/api/matchup`, () => HttpResponse.json(body)));
    // 模擬切回視窗觸發 React Query 重新抓取。
    const refocus = () => act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    const user = userEvent.setup();
    renderAt("/matchup");
    await pickSwap(user);
    await compareTable();
    body = MATCHUP_UNAVAILABLE;
    refocus();
    await screen.findByText("今日無建議");
    // 切回視窗時試算查詢本身也會重抓，只比對建議恢復之後有沒有再送出試算。
    const before = calls.length;
    body = MATCHUP;
    refocus();
    expect(await dropSelect()).toHaveValue("");
    expect(addSelect()).toHaveValue("");
    expect(calls).toHaveLength(before);
    focusManager.setFocused(undefined);
  });

  it("shows swap error inside the panel", async () => {
    const detail = "guard is not an active (non-IL) player of team Chris";
    recordSwaps(() => HttpResponse.json({ detail }, { status: 400 }));
    const user = userEvent.setup();
    renderAt("/matchup");
    await user.selectOptions(await dropSelect(), "guard");
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(screen.getByRole("table", { name: "類別" })).toBeInTheDocument();
  });
});
