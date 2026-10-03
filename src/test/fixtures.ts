import type { TeamSummary } from "@/features/teams/queries";
import type { HistoryPoint, PlayerDetail, ValuationList } from "@/features/valuation/queries";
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
      per_game_total: null, per_game_rank: null },
    { rank: 1, player_id: "jok", name: "Nikola Jokić", team: "DEN", position: "C", dollars: 83.8, total: 10.7,
      categories: { ...zero, reb: 2.1, dd: 3.3, tov: -1.4 }, minutes: 34.6, games: 70.1, adjusted: false,
      games_played: null, games_remaining: null, per_game_total: 9.8, per_game_rank: 2 },
    { rank: 2, player_id: "guard", name: "Guard Guy", team: "BOS", position: "G", dollars: 20.4, total: 3.0,
      categories: { ...zero, tpm: 1.5 }, minutes: 30.0, games: 75.0, adjusted: true,
      games_played: null, games_remaining: null, per_game_total: 4.1, per_game_rank: 1 },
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

const ref = (player_id: string, name: string | null, nba_team: string | null): PlayerRef => ({ player_id, name, nba_team });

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
  trades: {
    main: [
      { rank: 1, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")],
        get: [ref("jok", "Nikola Jokić", "DEN"), ref("999", null, null)],
        fill: null, drop: ref("fa", "Free Agent", null),
        delta: 0.42, gain_cat: "ast", loss_cat: "tov", dollar_diff: 7.5 },
    ],
    near_even: [
      { rank: 1, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: ref("jok", "Nikola Jokić", "DEN"), drop: null,
        delta: 0.05, gain_cat: null, loss_cat: null, dollar_diff: 3.2 },
    ],
  },
  missing: [{ player: ref("999", null, null), team: "Rival" }],
};

export const TEAMS: TeamSummary[] = [
  { team: "Chris", is_mine: true, expected_wins: 6.25 },
  { team: "Rival", is_mine: false, expected_wins: 5.1 },
  { team: "IU 信徒", is_mine: false, expected_wins: null },
];
