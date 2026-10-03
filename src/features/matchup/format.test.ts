import { describe, expect, it } from "vitest";
import { formatWins } from "./format";

describe("matchup format", () => {
  it("formats expected wins with one decimal and dash for null", () => {
    expect(formatWins(6.44)).toBe("6.4");
    expect(formatWins(4.56)).toBe("4.6");
    expect(formatWins(null)).toBe("—");
  });
});
