import { describe, expect, it } from "vitest";
import { scoreBackground } from "@/features/valuation/format";
import { categoryLabel, formatDelta, formatDollarDiff, injuryLabel, isStale, rateBackground } from "./format";

describe("moves format", () => {
  it("colors win rates around 0.5 and caps at ±0.3", () => {
    expect(rateBackground(0.5)).toBe("transparent");
    expect(rateBackground(0.65)).toBe("rgba(22, 163, 74, 0.3)");
    expect(rateBackground(0.35)).toBe("rgba(220, 38, 38, 0.3)");
    expect(rateBackground(0.8)).toBe(scoreBackground(3));
    expect(rateBackground(0.95)).toBe(scoreBackground(3));
    expect(rateBackground(0.1)).toBe(scoreBackground(-3));
  });

  it("labels injuries with an unpadded return date, omitting it for OFS or when unknown", () => {
    expect(injuryLabel({ status: "OUT", return_date: "2026-11-09" })).toBe("OUT・11/9");
    expect(injuryLabel({ status: "GTD", return_date: "2026-11-02" })).toBe("GTD・11/2");
    expect(injuryLabel({ status: "OFS", return_date: "2027-10-01" })).toBe("OFS");
    expect(injuryLabel({ status: "OUT", return_date: null })).toBe("OUT");
  });

  it("labels categories and shows dash for null", () => {
    expect(categoryLabel("tov")).toBe("TO");
    expect(categoryLabel("fg_pct")).toBe("FG%");
    expect(categoryLabel(null)).toBe("—");
  });

  it("formats signed deltas and dollar differences", () => {
    expect(formatDelta(0.31)).toBe("+0.31");
    expect(formatDelta(-0.05)).toBe("-0.05");
    expect(formatDelta(0)).toBe("0.00");
    expect(formatDelta(0.001)).toBe("0.00");
    expect(formatDelta(-0.001)).toBe("0.00");
    expect(formatDelta(-0.004)).toBe("0.00");
    expect(formatDelta(0.005)).toBe("+0.01");
    expect(formatDollarDiff(7.5)).toBe("+$8");
    expect(formatDollarDiff(-3.4)).toBe("-$3");
    expect(formatDollarDiff(0.2)).toBe("$0");
  });

  it("is stale only when older than two days", () => {
    const now = Date.parse("2026-11-05T01:05:01Z");
    expect(isStale("2026-11-03T01:05:00Z", now)).toBe(true);
    expect(isStale("2026-11-03T01:05:01Z", now)).toBe(false);
    expect(isStale("2026-11-04T23:00:00Z", now)).toBe(false);
  });
});
