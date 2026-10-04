import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";

describe("Layout", () => {
  it("redirects / to the valuation page and highlights its nav item", async () => {
    renderAt("/");
    const link = await screen.findByRole("link", { name: /球員估值/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "功能" })).toBeInTheDocument();
  });

  it("clicking the nav item shows the valuation page", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /球員估值/ }));
    expect(screen.getByRole("heading", { level: 1, name: "球員估值" })).toBeInTheDocument();
    expect(await screen.findByText("Nikola Jokić")).toBeInTheDocument();
  });

  it("clicking 交易建議 shows the moves page", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /交易建議/ }));
    expect(screen.getByRole("heading", { level: 1, name: "交易建議" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /交易建議/ })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByText(/B 季中快照 2026-11-03/)).toBeInTheDocument();
  });

  it("clicking 隊伍 shows my team's page", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/");
    await user.click(await screen.findByRole("link", { name: /隊伍/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(screen.getByRole("link", { name: /隊伍/ })).toHaveAttribute("aria-current", "page");
  });

  it("clicking 對戰 shows the matchup page", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/");
    await user.click(await screen.findByRole("link", { name: /對戰/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "對戰摘要" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/matchup");
    expect(screen.getByRole("link", { name: /對戰/ })).toHaveAttribute("aria-current", "page");
  });
});
