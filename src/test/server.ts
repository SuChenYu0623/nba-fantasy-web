import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import type { TeamDetail } from "@/features/teams/queries";
import {
  DETAILS, HISTORY, INSEASON, MATCHUP, MOVES, PRESEASON_WITH_SNAPSHOT, TEAM, TEAM_INSEASON, TEAMS, VALUATIONS,
} from "./fixtures";

export const API = "http://api.test";

export const viewOf = (request: Request) => new URL(request.url).searchParams.get("view");

// 隊名由實際送出的（已編碼）路徑還原，確認中文與空白往返正確；不在 TEAMS 的隊名同 API 回 404。
function teamResponse(request: Request, detail: TeamDetail) {
  const team = decodeURIComponent(new URL(request.url).pathname.slice("/api/teams/".length));
  const summary = TEAMS.find((t) => t.team === team);
  return summary
    ? HttpResponse.json({ ...detail, team, is_mine: summary.is_mine, expected_wins: summary.expected_wins })
    : HttpResponse.json({ detail: `team ${team} not found` }, { status: 404 });
}

// 預設：開季前，該季沒有季中快照。
export const server = setupServer(
  http.get(`${API}/api/valuations/meta`, () => HttpResponse.json(VALUATIONS.meta)),
  http.get(`${API}/api/valuations`, ({ request }) =>
    viewOf(request) === "inseason"
      ? HttpResponse.json({ detail: "season 2027 has no in-season snapshot yet" }, { status: 404 })
      : HttpResponse.json(VALUATIONS)),
  http.get(`${API}/api/valuations/:playerId`, ({ params }) => {
    const detail = DETAILS[params.playerId as string];
    return detail
      ? HttpResponse.json(detail)
      : HttpResponse.json({ detail: `player ${params.playerId} has no valuation for season 2027` }, { status: 404 });
  }),
  // 回應的 run.team 跟著請求的 team（省略時為 MOVES 的 Chris），模擬 API 依隊伍回傳。
  http.get(`${API}/api/moves`, ({ request }) => {
    const team = new URL(request.url).searchParams.get("team");
    return HttpResponse.json(team ? { ...MOVES, run: { ...MOVES.run, team } } : MOVES);
  }),
  http.get(`${API}/api/teams`, () => HttpResponse.json(TEAMS)),
  http.get(`${API}/api/teams/:team`, ({ request }) => teamResponse(request, TEAM)),
  // run.team 跟著請求的 team（省略時為 MATCHUP 的 Chris）；不在 TEAMS 的隊名同 API 回 404。
  http.get(`${API}/api/matchup`, ({ request }) => {
    const team = new URL(request.url).searchParams.get("team");
    if (team === null) return HttpResponse.json(MATCHUP);
    return TEAMS.some((t) => t.team === team)
      ? HttpResponse.json({ ...MATCHUP, run: { ...MATCHUP.run, team } })
      : HttpResponse.json({ detail: `team ${team} not found` }, { status: 404 });
  }),
);

/** 該季已有季中快照：省略 view 時回季中。 */
export function withInseason() {
  server.use(
    http.get(`${API}/api/valuations/meta`, ({ request }) =>
      HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT.meta : INSEASON.meta)),
    http.get(`${API}/api/valuations`, ({ request }) =>
      HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT : INSEASON)),
    http.get(`${API}/api/valuations/:playerId/history`, ({ params }) =>
      HttpResponse.json(HISTORY[params.playerId as string] ?? [])),
    http.get(`${API}/api/teams/:team`, ({ request }) => teamResponse(request, TEAM_INSEASON)),
  );
}
