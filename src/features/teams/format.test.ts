import { describe, expect, it } from "vitest";
import { categoryLabel } from "@/features/moves/format";
import { DETAILS, TEAM } from "@/test/fixtures";
import { formatField, STAT_FIELDS, teamPath } from "./format";

describe("teams format", () => {
  it("encodes team names in the path", () => {
    expect(teamPath("Chris")).toBe("/teams/Chris");
    expect(teamPath("IU 信徒")).toBe("/teams/IU%20%E4%BF%A1%E5%BE%92");
  });

  it("lists stat columns in the team page order", () => {
    expect(STAT_FIELDS.map(([, key]) => categoryLabel(key)))
      .toEqual(["PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%", "DD"]);
  });

  it("formats player lines with DD as a probability", () => {
    const g = DETAILS.guard.projection.per_game;
    expect(formatField(g, "pts")).toBe("18.0");
    expect(formatField(g, "fg_pct")).toBe("42.9%");
    expect(formatField(g, "ft_pct")).toBe("—");
    expect(formatField(g, "dd_rate")).toBe("5.0%");
  });

  it("formats sum lines with DD as a count", () => {
    const sum = TEAM.totals.projection.per_game;
    expect(formatField(sum, "dd_rate", true)).toBe("0.9");
    expect(formatField(sum, "fg_pct", true)).toBe("51.6%");
  });
});
