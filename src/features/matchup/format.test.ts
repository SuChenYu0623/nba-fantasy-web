import { describe, expect, it } from "vitest";
import { dayLabel, formatAmount, formatWinChange, formatWinProb, slotLabel, winTone } from "./format";

describe("matchup format", () => {
  it("formats win probabilities as whole percents and dash for null", () => {
    expect(formatWinProb(0.57)).toBe("57%");
    expect(formatWinProb(0.574)).toBe("57%");
    expect(formatWinProb(0.576)).toBe("58%");
    expect(formatWinProb(1)).toBe("100%");
    expect(formatWinProb(0)).toBe("0%");
    expect(formatWinProb(null)).toBe("—");
  });

  it("colors win probabilities by the shown percent", () => {
    expect(winTone(0.57)).toBe("text-green-600");
    expect(winTone(0.506)).toBe("text-green-600"); // 顯示 51%
    expect(winTone(0.5)).toBe("");
    expect(winTone(0.504)).toBe(""); // 顯示 50%
    expect(winTone(0.496)).toBe(""); // 顯示 50%
    expect(winTone(0.43)).toBe("text-red-600");
    expect(winTone(null)).toBe("");
  });

  it("formats win probability changes as signed percentage points", () => {
    expect(formatWinChange(0.032)).toBe("+3.2%");
    expect(formatWinChange(0.1)).toBe("+10.0%");
    expect(formatWinChange(0.00004)).toBe("+0.0%"); // 分析端只寫 ΔW > 0；極小值照四捨五入顯示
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
