import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABELS, formatDollars, formatPct, formatScore, formatStat, methodLabel, scoreBackground, seasonLabel,
} from "./format";

describe("format", () => {
  it("labels seasons and methods", () => {
    expect(seasonLabel(2027)).toBe("2026-27");
    expect(seasonLabel(2030)).toBe("2029-30");
    expect(methodLabel("g")).toBe("G-score");
    expect(methodLabel("z")).toBe("Z-score");
  });

  it("formats numbers", () => {
    expect(formatDollars(83.6)).toBe("$84");
    expect(formatDollars(0)).toBe("$0");
    expect(formatScore(-1.444)).toBe("-1.44");
    expect(formatStat(27.06)).toBe("27.1");
    expect(formatPct(0.5823)).toBe("58.2%");
    expect(formatPct(null)).toBe("—");
  });

  it("colors scores by sign and caps intensity at ±3", () => {
    expect(scoreBackground(3)).toBe(scoreBackground(7));
    expect(scoreBackground(-3)).toBe(scoreBackground(-9));
    expect(scoreBackground(1.5)).toBe("rgba(22, 163, 74, 0.3)");
    expect(scoreBackground(-1.5)).toBe("rgba(220, 38, 38, 0.3)");
    expect(scoreBackground(0)).toBe("transparent");
  });

  it("lists the 11 categories in spec order", () => {
    expect(CATEGORY_LABELS.map(([, label]) => label)).toEqual(
      ["FG%", "FT%", "3PTM", "3P%", "PTS", "REB", "AST", "ST", "BLK", "TO", "DD"]);
  });
});
