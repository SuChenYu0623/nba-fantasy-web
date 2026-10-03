import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";

async function openPlayer(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByText(name));
  return screen.findByRole("dialog");
}

describe("PlayerDrawer", () => {
  it("shows the projected per-game stats", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(within(dialog).getByRole("heading", { name: /Nikola Jokić/ })).toBeInTheDocument();
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).getByText("10.6 / 18.2")).toBeInTheDocument();
    expect(within(dialog).getByText("58.2%")).toBeInTheDocument();
    expect(within(dialog).getByText("81.0%")).toBeInTheDocument();
  });

  it("null pct shows dash", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Guard Guy");
    const ftRow = (await within(dialog).findByText("FT")).closest("tr")!;
    expect(within(ftRow).getByText("—")).toBeInTheDocument();
    expect(within(dialog).getByText(/已人工調整/)).toBeInTheDocument();
  });

  it("clicking another row switches the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await openPlayer(user, "Nikola Jokić");
    await user.click(screen.getAllByText("Guard Guy")[0]);
    await waitFor(() =>
      expect(within(screen.getByRole("dialog")).getByRole("heading", { name: /Guard Guy/ })).toBeInTheDocument());
  });

  it("escape closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await openPlayer(user, "Nikola Jokić");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("close button closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    await user.click(within(dialog).getByRole("button", { name: "關閉" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows the API message when the player has no valuation", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Free Agent");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("player fa has no valuation for season 2027");
  });
});
