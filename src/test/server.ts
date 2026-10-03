import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { DETAILS, HISTORY, INSEASON, MOVES, PRESEASON_WITH_SNAPSHOT, TEAMS, VALUATIONS } from "./fixtures";

export const API = "http://api.test";

export const viewOf = (request: Request) => new URL(request.url).searchParams.get("view");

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
  );
}
