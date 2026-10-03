import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";

describe("Layout", () => {
  it("redirects / to the valuation page and highlights its nav item", async () => {
    renderAt("/");
    const link = await screen.findByRole("link", { name: /球員估值/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "功能" })).toBeInTheDocument();
  });
});
