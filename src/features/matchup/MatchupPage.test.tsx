import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MATCHUP, MATCHUP_UNDECIDED } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withMatchup = (body: object) => server.use(http.get(`${API}/api/matchup`, () => HttpResponse.json(body)));

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

const summary = () => screen.findByRole("region", { name: "對戰摘要" });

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
});
