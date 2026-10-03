import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { DETAILS, TEAM, TEAMS, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";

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

  it("lists players with projection columns and two sum rows", async () => {
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "位置", "球員", "NBA 隊", "Yahoo 位置", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%",
      "DD機率", "每週場數", "整季排名", "每場排名", "金額",
    ]);
    expect(rowTexts("球員", 1)).toEqual([
      "PG", "Guard Guy", "BOS", "PG,SG", "18.0", "3.0", "6.0", "1.0", "0.2", "2.0", "2.5", "42.9%", "—", "38.5%",
      "5.0%", "3.3", "2", "1", "$20",
    ]);
    expect(rowTexts("球員", 2).slice(0, 2)).toEqual(["C", "Nikola Jokić"]);
    expect(rowTexts("球員", 3)).toEqual(["BN", "999", "—", "SF", ...Array<string>(11).fill("—"), "—", "—", "—", "—"]);
    expect(rowTexts("球員", 4).slice(-4)).toEqual(["0.5", "40", "—", "$5"]);
    expect(rowTexts("球員", 5)).toEqual([
      "場均加總", "45.1", "15.4", "15.8", "2.4", "1.0", "5.1", "3.7", "51.6%", "83.9%", "37.8%", "0.9", "", "", "", "",
    ]);
    expect(rowTexts("球員", 6)).toEqual([
      "每週總量", "154.3", "53.3", "54.1", "8.2", "3.5", "17.5", "12.5", "51.8%", "84.2%", "37.9%", "3.0", "", "", "", "",
    ]);
  });

  it("dims IL rows only", async () => {
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "球員" });
    expect(screen.getByText("Hurt Guy").closest("tr")).toHaveClass("opacity-50");
    expect(screen.getByText("Guard Guy").closest("tr")).not.toHaveClass("opacity-50");
  });

  it("actual mode before the season hides the player table", async () => {
    renderAt("/teams/Chris?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "球員" })).not.toBeInTheDocument();
  });

  it("actual mode lists actual per-game stats and games played", async () => {
    withInseason();
    renderAt("/teams/Chris?mode=actual");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "位置", "球員", "NBA 隊", "Yahoo 位置", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%",
      "DD機率", "已出賽",
    ]);
    expect(rowTexts("球員", 1)).toEqual([
      "PG", "Guard Guy", "BOS", "PG,SG", "20.5", "3.2", "5.5", "1.1", "0.3", "2.2", "2.8", "46.7%", "—", "40.0%",
      "0.0%", "12",
    ]);
    expect(rowTexts("球員", 3)).toEqual(["BN", "999", "—", "SF", ...Array<string>(11).fill("—"), "0"]);
    expect(rowTexts("球員", 5)).toEqual([
      "場均加總", "45.5", "16.2", "15.5", "2.6", "1.2", "5.2", "3.8", "51.5%", "80.0%", "38.0%", "0.9", "",
    ]);
    expect(rowTexts("球員", 6).slice(0, 2)).toEqual(["每週總量", "160.0"]);
  });

  it("clicking a player name opens the drawer; players without projection are plain text", async () => {
    const user = userEvent.setup();
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
  });

  it("switching team closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    await screen.findByRole("dialog");
    await user.selectOptions(screen.getByRole("combobox", { name: "隊伍" }), "IU 信徒");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("drawer uses the team page's view", async () => {
    withInseason();
    const seen: (string | null)[] = [];
    // 路徑寫死 jok：:playerId 會連 /api/valuations/meta 一起攔走。
    server.use(http.get(`${API}/api/valuations/jok`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(DETAILS.jok);
    }));
    const user = userEvent.setup();
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
    expect(seen).toEqual(["inseason"]);
  });

  it("names are plain text until the valuation meta has loaded", async () => {
    server.use(http.get(`${API}/api/valuations/meta`, async () => {
      await delay(100);
      return HttpResponse.json(VALUATIONS.meta);
    }));
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Guard Guy" })).toBeInTheDocument();
  });
});
