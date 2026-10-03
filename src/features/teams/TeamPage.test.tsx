import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { TEAM, TEAMS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, withInseason } from "@/test/server";

const rowTexts = (table: string, index: number) =>
  within(within(screen.getByRole("table", { name: table })).getAllByRole("row")[index])
    .getAllByRole("cell").map((c) => c.textContent);

// 數字與「/ 11 每週預期勝類數」在不同 span，取外層 <p> 比對整段文字。
const winsText = () => screen.getByText(/每週預期勝類數/).closest("p");

describe("TeamPage", () => {
  it("/teams redirects to my team", async () => {
    const { router } = renderAt("/teams");
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("Chris");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
  });

  it("/teams falls back to the first team when none is mine", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json([TEAMS[1], { ...TEAMS[0], is_mine: false }])));
    const { router } = renderAt("/teams");
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Rival");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
  });

  it("/teams shows the API detail when there are no rosters", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 })));
    renderAt("/teams");
    expect(await screen.findByRole("alert"))
      .toHaveTextContent("no league rosters; run nba-analysis moves --season <season>");
  });

  it("shows a skeleton, then expected wins and the projection totals", async () => {
    renderAt("/teams/Chris");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "整隊" });
    expect(winsText()).toHaveTextContent("6.25 / 11 每週預期勝類數");
    expect(screen.getByRole("button", { name: "預測" })).toHaveAttribute("aria-pressed", "true");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%", "DD"]);
    expect(rowTexts("整隊", 1))
      .toEqual(["每週總量", "154.3", "53.3", "54.1", "8.2", "3.5", "17.5", "12.5", "51.8%", "84.2%", "37.9%", "3.0"]);
    expect(rowTexts("整隊", 2))
      .toEqual(["場均加總", "45.1", "15.4", "15.8", "2.4", "1.0", "5.1", "3.7", "51.6%", "83.9%", "37.8%", "0.9"]);
    expect(rowTexts("整隊", 3))
      .toEqual(["勝率", "58.0%", "85.0%", "66.0%", "47.0%", "39.0%", "15.0%", "52.0%", "61.0%", "44.0%", "50.0%", "69.0%"]);
  });

  it("colors win rates like the moves page", async () => {
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    const rates = within(within(screen.getByRole("table", { name: "整隊" })).getAllByRole("row")[3]).getAllByRole("cell");
    expect(rates[2]).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" }); // REB 0.85
    expect(rates[6]).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" }); // TO 0.15
    expect(rates[10].style.backgroundColor).toBe("transparent"); // 3P% 0.5
  });

  it("shows dashes without a moves run", async () => {
    server.use(http.get(`${API}/api/teams/:team`, () =>
      HttpResponse.json({ ...TEAM, expected_wins: null, category_rates: null })));
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    expect(winsText()).toHaveTextContent("— / 11 每週預期勝類數");
    expect(rowTexts("整隊", 3)).toEqual(["勝率", ...Array<string>(11).fill("—")]);
  });

  it("actual mode before the season shows 開季後才有", async () => {
    renderAt("/teams/Chris?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "本季實際" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("table", { name: "整隊" })).not.toBeInTheDocument();
  });

  it("actual mode shows actual totals with dashes for win rates", async () => {
    withInseason();
    renderAt("/teams/Chris?mode=actual");
    await screen.findByRole("table", { name: "整隊" });
    expect(rowTexts("整隊", 1)[1]).toBe("160.0");
    expect(rowTexts("整隊", 2))
      .toEqual(["場均加總", "45.5", "16.2", "15.5", "2.6", "1.2", "5.2", "3.8", "51.5%", "80.0%", "38.0%", "0.9"]);
    expect(rowTexts("整隊", 3)).toEqual(["勝率", ...Array<string>(11).fill("—")]);
    expect(screen.getByText("每週總量為開季以來 2 週的平均")).toBeInTheDocument();
  });

  it("switching mode writes ?mode=", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    await user.click(screen.getByRole("button", { name: "本季實際" }));
    expect(router.state.location.search).toBe("?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
  });

  it("ignores an invalid mode param", async () => {
    renderAt("/teams/Chris?mode=foo");
    await screen.findByRole("table", { name: "整隊" });
    expect(screen.getByRole("button", { name: "預測" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switching team keeps the mode and encodes the team name", async () => {
    const seen: string[] = [];
    server.use(http.get(`${API}/api/teams/:team`, ({ request }) => {
      seen.push(decodeURIComponent(new URL(request.url).pathname));
      return HttpResponse.json(seen.length === 1 ? TEAM : { ...TEAM, team: "IU 信徒", is_mine: false, expected_wins: null });
    }));
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Chris?mode=actual");
    await screen.findByText("開季後才有");
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "IU 信徒");
    await waitFor(() => expect(winsText()).toHaveTextContent("— / 11 每週預期勝類數"));
    expect(decodeURIComponent(router.state.location.pathname)).toBe("/teams/IU 信徒");
    expect(router.state.location.search).toBe("?mode=actual");
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["/api/teams/Chris", "/api/teams/IU 信徒"]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
