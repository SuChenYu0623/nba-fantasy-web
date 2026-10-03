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
});
