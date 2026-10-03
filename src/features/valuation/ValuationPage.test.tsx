import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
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
