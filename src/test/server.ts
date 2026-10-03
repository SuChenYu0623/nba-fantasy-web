import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { DETAILS, VALUATIONS } from "./fixtures";

export const API = "http://api.test";

export const server = setupServer(
  http.get(`${API}/api/valuations`, () => HttpResponse.json(VALUATIONS)),
  http.get(`${API}/api/valuations/:playerId`, ({ params }) => {
    const detail = DETAILS[params.playerId as string];
    return detail
      ? HttpResponse.json(detail)
      : HttpResponse.json({ detail: `player ${params.playerId} has no valuation for season 2027` }, { status: 404 });
  }),
);
