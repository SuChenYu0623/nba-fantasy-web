import type { TeamDetail, TeamSummary } from "@/features/teams/queries";
import type { HistoryPoint, PlayerDetail, ValuationList } from "@/features/valuation/queries";
import type { Matchup, Swaps } from "@/features/matchup/queries";
import type { Moves, PlayerRef } from "@/features/moves/queries";

const zero = { fg_pct: 0, ft_pct: 0, tpm: 0, tp_pct: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, dd: 0 };

export const VALUATIONS: ValuationList = {
  meta: {
    season: 2027, view: "preseason", as_of: null, has_inseason: false,
    method: "g", params_hash: "c9f533b1e8bf8c28", generated_at: "2026-10-03T07:17:56Z",
    player_count: 3, paid_count: 2, available_seasons: [2027],
  },
  players: [
    { rank: 3, player_id: "fa", name: "Free Agent", team: null, position: null, dollars: 0, total: -1.0,
      categories: zero, minutes: 10.0, games: 20.0, adjusted: false, games_played: null, games_remaining: null,
      per_game_total: null, per_game_rank: null,
      fantasy_team: null, is_mine: false },
    { rank: 1, player_id: "jok", name: "Nikola Jokić", team: "DEN", position: "C", dollars: 83.8, total: 10.7,
      categories: { ...zero, reb: 2.1, dd: 3.3, tov: -1.4 }, minutes: 34.6, games: 70.1, adjusted: false,
      games_played: null, games_remaining: null, per_game_total: 9.8, per_game_rank: 2,
      fantasy_team: "我的隊", is_mine: true },
    { rank: 2, player_id: "guard", name: "Guard Guy", team: "BOS", position: "G", dollars: 20.4, total: 3.0,
      categories: { ...zero, tpm: 1.5 }, minutes: 30.0, games: 75.0, adjusted: true,
      games_played: null, games_remaining: null, per_game_total: 4.1, per_game_rank: 1,
      fantasy_team: "Other FC", is_mine: false },
  ],
};

export const INSEASON: ValuationList = {
  meta: { ...VALUATIONS.meta, view: "inseason", as_of: "2026-11-03", has_inseason: true, generated_at: "2026-11-03T07:17:56Z" },
  players: VALUATIONS.players.map((p) => ({ ...p, dollars: p.dollars / 2, games: 58.3, games_played: 12, games_remaining: 58.3 })),
};

export const PRESEASON_WITH_SNAPSHOT: ValuationList = { ...VALUATIONS, meta: { ...VALUATIONS.meta, has_inseason: true } };

const player = (id: string) => VALUATIONS.players.find((p) => p.player_id === id)!;

export const DETAILS: Record<string, PlayerDetail> = {
  jok: {
    valuation: player("jok"),
    projection: { minutes: 34.6, games: 70.1, adjusted: false, per_game: {
      pts: 27.1, reb: 12.4, ast: 9.8, stl: 1.4, blk: 0.8, tov: 3.1, tpm: 1.2,
      fgm: 10.6, fga: 18.2, fg_pct: 10.6 / 18.2, ftm: 4.7, fta: 5.6, ft_pct: 4.7 / 5.6,
      tpa: 3.3, tp_pct: 1.2 / 3.3, dd_rate: 0.81 } },
  },
  guard: {
    valuation: player("guard"),
    projection: { minutes: 30.0, games: 75.0, adjusted: true, per_game: {
      pts: 18.0, reb: 3.0, ast: 6.0, stl: 1.0, blk: 0.2, tov: 2.0, tpm: 2.5,
      fgm: 6.0, fga: 14.0, fg_pct: 6 / 14, ftm: 0, fta: 0, ft_pct: null,
      tpa: 6.5, tp_pct: 2.5 / 6.5, dd_rate: 0.05 } },
  },
};

export const HISTORY: Record<string, HistoryPoint[]> = {
  jok: [
    { as_of: "2026-11-02", dollars: 40.0, rank: 1, total: 9.0 },
    { as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 },
  ],
  guard: [{ as_of: "2026-11-03", dollars: 10.2, rank: 2, total: 3.0 }],
};

const ref = (player_id: string, name: string | null, nba_team: string | null, injury: PlayerRef["injury"] = null): PlayerRef =>
  ({ player_id, name, nba_team, injury });

export const MOVES: Moves = {
  run: {
    season: 2027,
    run_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    source: "B 季中快照 2026-11-03",
    as_of: "2026-11-03",
    team: "Chris",
    my_team: "Chris",
    variance_scale: 1.5,
    expected_wins: 6.25,
    category_rates: { fg_pct: 0.61, ft_pct: 0.44, tpm: 0.52, tp_pct: 0.5, pts: 0.58, reb: 0.85,
                      ast: 0.66, stl: 0.47, blk: 0.39, tov: 0.15, dd: 0.69 },
    rosters_dirty: false,
  },
  teams: ["Chris", "Rival", "IU 信徒"],
  waiver: [
    { rank: 1, add: ref("guard", "Guard Guy", "BOS"), drop: ref("fa", "Free Agent", null),
      delta: 0.31, gain_cat: "blk", loss_cat: null },
  ],
  // opp_delta 為對方的 ΔE：正值、剛好 0（不可顯示成 null）、負值（只會出現在接近等值）、null（0009 之前的舊資料）各一列。
  trades: {
    win_win: [
      { rank: 1, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")],
        get: [ref("jok", "Nikola Jokić", "DEN"), ref("999", null, null)],
        fill: null, drop: ref("fa", "Free Agent", null),
        delta: 0.42, opp_delta: 0.15, gain_cat: "ast", loss_cat: "tov", dollar_diff: 7.5 },
      { rank: 2, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: null, drop: null,
        delta: 0.2, opp_delta: 0, gain_cat: "blk", loss_cat: null, dollar_diff: 1.2 },
    ],
    near_even: [
      { rank: 1, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: ref("jok", "Nikola Jokić", "DEN"), drop: null,
        delta: 0.05, opp_delta: -0.08, gain_cat: null, loss_cat: null, dollar_diff: 3.2 },
      { rank: 2, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")], get: [ref("fa", "Free Agent", null)],
        fill: null, drop: null,
        delta: 0.03, opp_delta: null, gain_cat: null, loss_cat: null, dollar_diff: -1.4 },
    ],
  },
  missing: [{ player: ref("999", null, null), team: "Rival" }],
};

export const TEAMS: TeamSummary[] = [
  { team: "Chris", is_mine: true, expected_wins: 6.25 },
  { team: "Rival", is_mine: false, expected_wins: 5.1 },
  { team: "IU 信徒", is_mine: false, expected_wins: null },
];

type Line = TeamDetail["totals"]["projection"]["per_game"];

const line = (o: Partial<Line>): Line => ({
  pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, tpm: 0, fgm: 0, fga: 0, fg_pct: null,
  ftm: 0, fta: 0, ft_pct: null, tpa: 0, tp_pct: null, dd_rate: 0, ...o,
});

const notPlayed = { games: 0, per_game: null };

// 依 API 順序（slot PG、C、BN、IL）；999 沒有預測，hurt 在 IL。加總只計非 IL，數值直接寫死（網頁不計算）。
export const TEAM: TeamDetail = {
  team: "Chris",
  is_mine: true,
  view: "preseason",
  expected_wins: 6.25,
  category_rates: MOVES.run.category_rates,
  players: [
    { player: ref("guard", "Guard Guy", "BOS"), slot: "PG", yahoo_positions: "PG,SG",
      projection: { per_game: DETAILS.guard.projection.per_game, weekly_games: 3.3, categories: player("guard").categories,
                    rank: 2, per_game_rank: 1, dollars: 20.4 },
      actual: notPlayed },
    { player: ref("jok", "Nikola Jokić", "DEN"), slot: "C", yahoo_positions: "C",
      projection: { per_game: DETAILS.jok.projection.per_game, weekly_games: 3.5, categories: player("jok").categories,
                    rank: 1, per_game_rank: 2, dollars: 83.8 },
      actual: notPlayed },
    { player: ref("999", null, null), slot: "BN", yahoo_positions: "SF", projection: null, actual: notPlayed },
    { player: ref("hurt", "Hurt Guy", "LAL"), slot: "IL", yahoo_positions: "SG",
      projection: { per_game: line({ pts: 15.0, fgm: 5, fga: 11, fg_pct: 5 / 11, dd_rate: 0.02 }), weekly_games: 0.5,
                    categories: zero, rank: 40, per_game_rank: null, dollars: 5.0 },
      actual: notPlayed },
  ],
  totals: {
    projection: {
      per_game: line({ pts: 45.1, reb: 15.4, ast: 15.8, stl: 2.4, blk: 1.0, tov: 5.1, tpm: 3.7, fgm: 16.6, fga: 32.2,
                       fg_pct: 16.6 / 32.2, ftm: 4.7, fta: 5.6, ft_pct: 4.7 / 5.6, tpa: 9.8, tp_pct: 3.7 / 9.8, dd_rate: 0.86 }),
      weekly: line({ pts: 154.3, reb: 53.3, ast: 54.1, stl: 8.2, blk: 3.5, tov: 17.5, tpm: 12.5, fgm: 56.9, fga: 109.9,
                     fg_pct: 56.9 / 109.9, ftm: 16.5, fta: 19.6, ft_pct: 16.5 / 19.6, tpa: 33.0, tp_pct: 12.5 / 33, dd_rate: 3.0 }),
    },
    actual: null,
  },
};

const ACTUAL: Record<string, TeamDetail["players"][number]["actual"]> = {
  guard: { games: 12, per_game: line({ pts: 20.5, reb: 3.2, ast: 5.5, stl: 1.1, blk: 0.3, tov: 2.2, tpm: 2.8,
                                        fgm: 7, fga: 15, fg_pct: 7 / 15, tpa: 7, tp_pct: 0.4, dd_rate: 0 }) },
  jok: { games: 10, per_game: line({ pts: 25.0, reb: 13.0, ast: 10.0, stl: 1.5, blk: 0.9, tov: 3.0, tpm: 1.0,
                                      fgm: 10, fga: 18, fg_pct: 10 / 18, ftm: 4, fta: 5, ft_pct: 0.8, tpa: 3, tp_pct: 1 / 3,
                                      dd_rate: 0.9 }) },
  "999": notPlayed,
  hurt: { games: 3, per_game: line({ pts: 12.0, fgm: 4, fga: 10, fg_pct: 0.4 }) },
};

export const TEAM_INSEASON: TeamDetail = {
  ...TEAM,
  view: "inseason",
  players: TEAM.players.map((p) => ({ ...p, actual: ACTUAL[p.player.player_id] })),
  totals: {
    ...TEAM.totals,
    actual: {
      per_game: line({ pts: 45.5, reb: 16.2, ast: 15.5, stl: 2.6, blk: 1.2, tov: 5.2, tpm: 3.8, fgm: 17, fga: 33,
                       fg_pct: 17 / 33, ftm: 4, fta: 5, ft_pct: 0.8, tpa: 10, tp_pct: 0.38, dd_rate: 0.9 }),
      weekly: line({ pts: 160.0, reb: 57.0, ast: 54.0, stl: 9.0, blk: 4.0, tov: 18.0, tpm: 13.0, fgm: 60, fga: 116,
                     fg_pct: 60 / 116, ftm: 14, fta: 17.5, ft_pct: 0.8, tpa: 34, tp_pct: 13 / 34, dd_rate: 3.2 }),
      weeks: 2,
    },
  },
};

type Side = [number | null, number | null];
type Label = Matchup["categories"][number]["label"];

const side = ([actual, projected]: Side) => ({ actual, projected });
const cat = (category: string, mine: Side, opponent: Side, win_prob: number, label: Label) =>
  ({ category, mine: side(mine), opponent: side(opponent), win_prob, label });

// 第 3 週（7 天），as_of 11-04，我方建議從 11-05 起。
// 命中率類的 actual／projected 是 0–1 的比例（0.478 表示 47.8%）；FT% 我方目前沒有出手（null）。
// 標籤與 groups 由 API 依本週勝率 spec §2 計算（> 0.55 領先、0.45–0.55 含兩端拉鋸、< 0.45 落後）；這裡照同一規則填，
// 合計 5／4／2（同 spec 範例）。win_prob 0.57，opponent_win_prob ＝ 1 − win_prob。
export const MATCHUP: Matchup = {
  run: {
    season: 2027, week: 3, week_start: "2026-11-02", week_end: "2026-11-08",
    run_at: "2026-11-04T01:05:00Z", as_of: "2026-11-04", open_from: "2026-11-05", source: "B 季中快照 2026-11-04",
    my_team: "Chris", team: "Chris", variance_scale: 1.2, rosters_dirty: false,
  },
  opponent: "Rival",
  win_prob: 0.57,
  opponent_win_prob: 0.43,
  unavailable_reason: null,
  groups: { leading: 5, tossup: 4, trailing: 2 },
  categories: [
    cat("fg_pct", [0.478, 0.481], [0.452, 0.46], 0.71, "領先"),
    cat("ft_pct", [null, 0.8], [0.75, 0.775], 0.52, "拉鋸"),
    cat("tpm", [20, 51.5], [18, 44.0], 0.48, "拉鋸"),
    cat("tp_pct", [0.361, 0.37], [0.35, 0.362], 0.55, "拉鋸"),
    cat("pts", [312, 801.5], [280, 690.2], 0.93, "領先"),
    cat("reb", [120, 300.2], [150, 350.0], 0.05, "落後"),
    cat("ast", [70, 180.3], [60, 170.1], 0.45, "拉鋸"),
    cat("stl", [15, 40.2], [14, 38.0], 0.6, "領先"),
    cat("blk", [8, 20.1], [12, 28.0], 0.2, "落後"),
    cat("tov", [30, 75.2], [35, 80.1], 0.75, "領先"),
    cat("dd", [3, 7.5], [2, 5.0], 0.65, "領先"),
  ],
  lineup: {
    days: ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08"],
    // 依名單順序；hurt 在 IL，本週沒有任何先發列。
    players: [
      { player: ref("guard", "Guard Guy", "BOS"), yahoo_positions: "PG,SG", on_il: false,
        slots: { "2026-11-02": "PG", "2026-11-04": "PG", "2026-11-05": "G", "2026-11-07": "BN" }, bench_gain: {} },
      { player: ref("jok", "Nikola Jokić", "DEN"), yahoo_positions: "C", on_il: false,
        slots: { "2026-11-02": "C", "2026-11-03": "C", "2026-11-05": "C", "2026-11-06": "Util" }, bench_gain: {} },
      { player: ref("hurt", "Hurt Guy", "LAL"), yahoo_positions: "SG", on_il: true, slots: {}, bench_gain: {} },
    ],
    recommended_from: "2026-11-05",
  },
  // delta 為本週勝率變化 ΔW（0–1 的機率差；0.032 ＝ 3.2 個百分點）。
  streams: [
    { rank: 1, add: ref("fa", "Free Agent", null), drop: ref("999", null, null), add_games: 3, delta: 0.032,
      gain_cat: "blk", loss_cat: "tov" },
  ],
  // 以 team_a 的角度：win_prob_b ＝ 1 − win_prob_a，groups_a 為 team_a 的分組。第二組右方較高。
  pairs: [
    { team_a: "Chris", team_b: "Rival", win_prob_a: 0.57, win_prob_b: 0.43,
      groups_a: { leading: 5, tossup: 4, trailing: 2 } },
    { team_a: "IU 信徒", team_b: "Bench Mob", win_prob_a: 0.38, win_prob_b: 0.62,
      groups_a: { leading: 3, tossup: 3, trailing: 5 } },
  ],
};

// 季後賽對手未定（每週對戰 spec §4.6）：只排陣容（沒有建議日），沒有勝率、分組與 streaming；pairs 只列已確定的組。
export const MATCHUP_UNDECIDED: Matchup = {
  ...MATCHUP,
  opponent: null,
  win_prob: null,
  opponent_win_prob: null,
  groups: null,
  categories: MATCHUP.categories.map((c) => ({ ...c, opponent: null, win_prob: null, label: null })),
  lineup: { ...MATCHUP.lineup, recommended_from: null },
  streams: [],
  pairs: [MATCHUP.pairs[1]],
};

// 抓不到 Yahoo 比分（yahoo score spec §5.5）：我和對手兩隊不出建議，勝率、分組、各類數量與勝率為 null；
// 總覽只剩其他組。
export const MATCHUP_UNAVAILABLE: Matchup = {
  ...MATCHUP,
  run: { ...MATCHUP.run, open_from: "2026-11-04" },
  win_prob: null,
  opponent_win_prob: null,
  groups: null,
  unavailable_reason: "Yahoo 對戰比分抓取失敗：需要人工登入",
  categories: MATCHUP.categories.map((c) => ({ ...c, mine: { actual: null, projected: null },
    opponent: { actual: null, projected: null }, win_prob: null, label: null })),
  lineup: { ...MATCHUP.lineup, recommended_from: null },
  streams: [],
  pairs: [MATCHUP.pairs[1]],
};

// 換人試算：丟掉 Guard Guy，選項依 API 順序（delta 由高到低）。基準與選項的 11 類同 MATCHUP 的類別順序。
// Free Agent 有傷況；Other Agent 換後勝率較低（delta 為負）。
const SWAP_CATS = MATCHUP.categories.map((c) => c.category);
const swapOption = (add: PlayerRef, win_prob: number, shift: number) => ({
  add, add_games: 3, win_prob, delta: win_prob - 0.57, expected_wins: 5.5 + shift,
  categories: SWAP_CATS.map((category, i) => {
    const base = MATCHUP.categories[i].win_prob ?? 0;
    return { category, win_prob: base + shift / 10, delta: shift / 10 };
  }),
});

export const SWAPS: Swaps = {
  run: {
    season: 2027, week: 3, week_start: "2026-11-02", week_end: "2026-11-08", as_of: "2026-11-04",
    team: "Chris", opponent: "Rival",
  },
  drop: ref("guard", "Guard Guy", "BOS"),
  baseline: {
    win_prob: 0.57, expected_wins: 5.5,
    categories: MATCHUP.categories.map((c) => ({ category: c.category, win_prob: c.win_prob ?? 0 })),
  },
  options: [
    swapOption(ref("fa", "Free Agent", null, { status: "OUT", return_date: "2026-11-09" }), 0.612, 0.3),
    swapOption(ref("fa2", "Other Agent", "MIA"), 0.531, -0.2),
  ],
};
