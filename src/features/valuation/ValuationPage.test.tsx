import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const bodyNames = () =>
  within(screen.getByTestId("valuation-body")).getAllByRole("row").map((r) => within(r).getAllByRole("cell")[1].textContent);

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
});
