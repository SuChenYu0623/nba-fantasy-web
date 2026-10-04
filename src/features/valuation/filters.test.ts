import { describe, expect, it } from "vitest";
import { applyFilters, DEFAULT_FILTERS, normalizeName } from "./filters";

const rows = [
  { name: "Nikola Jokić", position: "C", dollars: 83, fantasy_team: "我的隊" },
  { name: "Luka Dončić", position: "G", dollars: 44, fantasy_team: "Other FC" },
  { name: "Bench Forward", position: "F", dollars: 0, fantasy_team: null },
  { name: null, position: null, dollars: 0, fantasy_team: null },
];

describe("filters", () => {
  it("normalizeName strips diacritics and lowercases", () => {
    expect(normalizeName("Jokić")).toBe("jokic");
    expect(normalizeName("Valančiūnas")).toBe("valanciunas");
  });

  it("default filters keep everything", () => {
    expect(applyFilters(rows, DEFAULT_FILTERS)).toHaveLength(4);
  });

  it("filters by position group", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, position: "C" }).map((r) => r.name)).toEqual(["Nikola Jokić"]);
  });

  it("searches names without accents", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, query: " doncic " }).map((r) => r.name)).toEqual(["Luka Dončić"]);
  });

  it("paidOnly keeps players worth at least $1", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, paidOnly: true })).toHaveLength(2);
  });

  it("combines all filters", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, position: "F", query: "bench", paidOnly: true })).toEqual([]);
  });

  it("hideRostered keeps only players without a fantasy team", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, hideRostered: true }).map((r) => r.name)).toEqual(["Bench Forward", null]);
  });

  it("markRostered does not remove rows", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, markRostered: true })).toHaveLength(4);
  });
});
