import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { DETAILS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";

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

  it("in-season mode shows remaining games and the value trend chart", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
    expect(within(dialog).getByText(/剩餘 70 場/)).toBeInTheDocument();
    expect(within(dialog).queryByText("資料累積中")).not.toBeInTheDocument();
  });

  it("fewer than two snapshots shows the accumulating message", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Guard Guy");
    expect(await within(dialog).findByText("資料累積中")).toBeInTheDocument();
    expect(within(dialog).queryByRole("figure", { name: "估值走勢圖" })).not.toBeInTheDocument();
  });

  it("preseason mode has no trend section", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/剩餘/)).not.toBeInTheDocument();
  });

  it("requests the detail in the current view", async () => {
    withInseason();
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations/:playerId`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(DETAILS.jok);
    }));
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(seen).toEqual(["inseason"]);
  });
});
