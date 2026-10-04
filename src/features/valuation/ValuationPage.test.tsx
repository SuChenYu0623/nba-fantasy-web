import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { INSEASON, PRESEASON_WITH_SNAPSHOT, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";

const bodyNames = () =>
  within(screen.getByTestId("valuation-body")).getAllByRole("row").map((r) => within(r).getAllByRole("cell")[2].textContent);

describe("ValuationPage", () => {
  it("shows the meta bar and rows sorted by dollars", async () => {
    renderAt("/valuations");
    expect(await screen.findByText(/2026-27/)).toBeInTheDocument();
    expect(screen.getByText(/G-score/)).toBeInTheDocument();
    expect(screen.getByText(/2 人 ≥ \$1 · 共 3 人/)).toBeInTheDocument();
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy", "Free Agent"]);
    expect(screen.getByRole("columnheader", { name: /金額/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("null team shows dash", async () => {
    renderAt("/valuations");
    const row = (await screen.findByText("Free Agent")).closest("tr")!;
    expect(within(row).getAllByText("—").length).toBeGreaterThanOrEqual(2);
  });

  it("shows per-game rank next to the season rank with dash for null", async () => {
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    expect(screen.getAllByRole("columnheader").slice(0, 3).map((h) => h.textContent))
      .toEqual(["整季排名", "每場排名", "球員"]);
    const cells = (name: string) =>
      within(screen.getByText(name).closest("tr")!).getAllByRole("cell").slice(0, 2).map((c) => c.textContent);
    expect(cells("Free Agent")).toEqual(["3", "—"]);
    expect(cells("Guard Guy")).toEqual(["2", "1"]);
  });

  it("sorts by per-game rank with nulls last in both directions", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /每場排名/ });
    await user.click(within(header).getByRole("button"));
    if (header.getAttribute("aria-sort") !== "ascending") await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(bodyNames()).toEqual(["Guard Guy", "Nikola Jokić", "Free Agent"]);
    await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "descending");
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy", "Free Agent"]);
  });

  it("sorts by a clicked column", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /總分/ });
    await user.click(within(header).getByRole("button"));
    if (header.getAttribute("aria-sort") !== "ascending") await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(bodyNames()[0]).toBe("Free Agent");
  });

  it("keeps the sort when the filters momentarily match nothing", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /總分/ });
    await user.click(within(header).getByRole("button"));
    await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    const search = screen.getByRole("searchbox", { name: "搜尋球員" });
    await user.type(search, "zzz");
    expect(screen.getByText("沒有符合的球員")).toBeInTheDocument();
    await user.clear(search);
    expect(screen.getByRole("columnheader", { name: /總分/ })).toHaveAttribute("aria-sort", "ascending");
    expect(bodyNames()[0]).toBe("Free Agent");
  });

  it("toggles only between ascending and descending", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /總分/ });
    for (let i = 0; i < 3; i++) {
      await user.click(within(header).getByRole("button"));
      expect(["ascending", "descending"]).toContain(header.getAttribute("aria-sort"));
    }
  });

  it("sorts text columns with locale-aware comparison", async () => {
    const user = userEvent.setup();
    const [a, b, c] = VALUATIONS.players;
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.json({
      ...VALUATIONS,
      players: [{ ...a, name: "Zed" }, { ...b, name: "Ömer" }, { ...c, name: "Adam" }],
    })));
    renderAt("/valuations");
    await screen.findByText("Zed");
    const header = screen.getByRole("columnheader", { name: /球員/ });
    await user.click(within(header).getByRole("button"));
    if (header.getAttribute("aria-sort") !== "ascending") await user.click(within(header).getByRole("button"));
    expect(bodyNames()).toEqual(["Adam", "Ömer", "Zed"]);
  });

  it("shows dash for null minutes and games", async () => {
    const [a, ...rest] = VALUATIONS.players;
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.json({
      ...VALUATIONS, players: [{ ...a, minutes: null, games: null }, ...rest],
    })));
    renderAt("/valuations");
    const cells = within((await screen.findByText(a.name!)).closest("tr")!).getAllByRole("cell");
    expect(cells[cells.length - 2]).toHaveTextContent("—");
    expect(cells[cells.length - 1]).toHaveTextContent("—");
  });

  it("dims $0 rows only", async () => {
    renderAt("/valuations");
    expect((await screen.findByText("Free Agent")).closest("tr")).toHaveClass("opacity-50");
    expect(screen.getByText("Nikola Jokić").closest("tr")).not.toHaveClass("opacity-50");
  });

  it("defaults show every row unshaded and without owner labels", async () => {
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy", "Free Agent"]);
    for (const name of ["Nikola Jokić", "Guard Guy"]) {
      const row = screen.getByText(name).closest("tr")!;
      expect(row).not.toHaveClass("bg-muted", "bg-sky-50");
    }
    expect(screen.queryByText("我的隊")).not.toBeInTheDocument();
    expect(screen.queryByText("Other FC")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "隱藏已被選走的球員" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "標示已被選走的球員" })).not.toBeChecked();
  });

  it("hides rostered players and keeps the option in the URL", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("checkbox", { name: "隱藏已被選走的球員" }));
    expect(bodyNames()).toEqual(["Free Agent"]);
    expect(router.state.location.search).toBe("?hideRostered=1");
    await user.click(screen.getByRole("checkbox", { name: "隱藏已被選走的球員" }));
    expect(bodyNames()).toHaveLength(3);
    expect(router.state.location.search).toBe("");
  });

  it("marks other teams gray and my team light blue with team labels", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("checkbox", { name: "標示已被選走的球員" }));
    const mine = screen.getByText("Nikola Jokić").closest("tr")!;
    const other = screen.getByText("Guard Guy").closest("tr")!;
    const free = screen.getByText("Free Agent").closest("tr")!;
    expect(mine).toHaveClass("bg-sky-50");
    expect(mine).not.toHaveClass("bg-muted");
    expect(within(mine).getByText("我的隊")).toBeInTheDocument();
    expect(other).toHaveClass("bg-muted");
    expect(other).not.toHaveClass("bg-sky-50");
    expect(within(other).getByText("Other FC")).toBeInTheDocument();
    expect(free).not.toHaveClass("bg-muted", "bg-sky-50");
    expect(free).toHaveClass("opacity-50");
    expect(router.state.location.search).toBe("?markRostered=1");
  });

  it("restores both options from the URL and keeps them when switching view", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/valuations?hideRostered=1&markRostered=1");
    expect(await screen.findByText("Free Agent")).toBeInTheDocument();
    expect(bodyNames()).toEqual(["Free Agent"]);
    expect(screen.getByRole("checkbox", { name: "隱藏已被選走的球員" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "標示已被選走的球員" })).toBeChecked();
    expect(screen.getByText("Free Agent").closest("tr")).not.toHaveClass("bg-muted", "bg-sky-50");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(new URLSearchParams(router.state.location.search).get("hideRostered")).toBe("1");
  });

  it("filters by position", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("button", { name: "C" }));
    expect(bodyNames()).toEqual(["Nikola Jokić"]);
  });

  it("search ignores accents", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.type(screen.getByRole("searchbox", { name: "搜尋球員" }), "jokic");
    expect(bodyNames()).toEqual(["Nikola Jokić"]);
  });

  it("paid-only hides $0 players", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("checkbox", { name: "只顯示 ≥ $1" }));
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy"]);
  });

  it("combined filters with no match show empty message", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("button", { name: "F" }));
    expect(screen.getByText("沒有符合的球員")).toBeInTheDocument();
    expect(screen.queryByTestId("valuation-body")).not.toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/valuations`, () =>
      HttpResponse.json({ detail: "no valuations found; run nba-analysis value --season <season>" }, { status: 404 })));
    renderAt("/valuations");
    expect(await screen.findByRole("alert")).toHaveTextContent("no valuations found; run nba-analysis value --season <season>");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.error()));
    renderAt("/valuations");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });

  it("defaults to in-season with snapshot date and in-season columns", async () => {
    withInseason();
    renderAt("/valuations");
    expect(await screen.findByText("$42")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "季中" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/快照 2026-11-03/)).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /剩餘金額/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /已出賽/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /剩餘場數/ })).toBeInTheDocument();
    const cells = within(screen.getByText("Nikola Jokić").closest("tr")!).getAllByRole("cell");
    expect(cells[cells.length - 2]).toHaveTextContent("12");
    expect(cells[cells.length - 1]).toHaveTextContent("58");
  });

  it("switching to 季前 writes ?view=preseason and shows preseason columns", async () => {
    withInseason();
    const user = userEvent.setup();
    const { router } = renderAt("/valuations");
    await screen.findByText("$42");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(await screen.findByText("$84")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?view=preseason");
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("columnheader", { name: /剩餘金額/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /已出賽/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/快照/)).not.toBeInTheDocument();
  });

  it("resets to the default sort when the sorted column is gone after switching view", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("$42");
    await user.click(within(screen.getByRole("columnheader", { name: /已出賽/ })).getByRole("button"));
    expect(screen.getByRole("columnheader", { name: /已出賽/ })).toHaveAttribute("aria-sort", expect.stringMatching(/ascending|descending/));
    await user.click(screen.getByRole("button", { name: "季前" }));
    await screen.findByText("$84");
    expect(screen.getByRole("columnheader", { name: /金額/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("keeps the previous table while the other view loads", async () => {
    withInseason();
    server.use(http.get(`${API}/api/valuations`, async ({ request }) => {
      if (viewOf(request) === "preseason") await delay(200);
      return HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT : INSEASON);
    }));
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("$42");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("$42")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "載入中" })).not.toBeInTheDocument();
    expect(await screen.findByText("$84")).toBeInTheDocument();
  });

  it("keeps the view from the URL", async () => {
    withInseason();
    renderAt("/valuations?view=preseason");
    expect(await screen.findByText("$84")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
  });

  it("disables 季中 with a tooltip before the season starts", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const inseason = screen.getByRole("button", { name: "季中" });
    expect(inseason).toBeDisabled();
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
    await user.hover(inseason.parentElement!);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("開季後才有季中估值");
  });

  it("inseason link without snapshot shows detail and 季前 recovers", async () => {
    const user = userEvent.setup();
    renderAt("/valuations?view=inseason");
    expect(await screen.findByRole("alert")).toHaveTextContent("season 2027 has no in-season snapshot yet");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(await screen.findByText("Nikola Jokić")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignores an invalid view param", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(VALUATIONS);
    }));
    renderAt("/valuations?view=foo");
    expect(await screen.findByText("Nikola Jokić")).toBeInTheDocument();
    expect(seen).toEqual([null]);
  });
});
