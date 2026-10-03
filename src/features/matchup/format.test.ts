import { describe, expect, it } from "vitest";
import { dayLabel, formatAmount, formatWins, slotLabel } from "./format";

describe("matchup format", () => {
  it("formats expected wins with one decimal and dash for null", () => {
    expect(formatWins(6.44)).toBe("6.4");
    expect(formatWins(4.56)).toBe("4.6");
    expect(formatWins(null)).toBe("—");
  });

  it("formats percent categories as percentages and counts as totals", () => {
    expect(formatAmount("fg_pct", 0.478)).toBe("47.8%");
    expect(formatAmount("tp_pct", 0.36)).toBe("36.0%");
    expect(formatAmount("pts", 312)).toBe("312.0");
    expect(formatAmount("tov", 75.24)).toBe("75.2");
    expect(formatAmount("ft_pct", null)).toBe("—");
  });

  it("labels days as month/day with the weekday", () => {
    expect(dayLabel("2026-11-02")).toBe("11/2（一）");
    expect(dayLabel("2026-11-08")).toBe("11/8（日）");
    expect(dayLabel("2026-12-13")).toBe("12/13（日）");
  });

  it("shows bench as 板凳 and no game as blank", () => {
    expect(slotLabel("BN")).toBe("板凳");
    expect(slotLabel("Util")).toBe("Util");
    expect(slotLabel(undefined)).toBe("");
  });
});
