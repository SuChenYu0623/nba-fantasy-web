export type PositionFilter = "ALL" | "G" | "F" | "C";

export interface Filters {
  position: PositionFilter;
  query: string;
  paidOnly: boolean;
}

export const DEFAULT_FILTERS: Filters = { position: "ALL", query: "", paidOnly: false };

export function normalizeName(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function applyFilters<T extends { name?: string | null; position?: string | null; dollars: number }>(
  rows: T[],
  f: Filters,
): T[] {
  const query = normalizeName(f.query.trim());
  return rows.filter(
    (r) =>
      (f.position === "ALL" || (r.position ?? "").startsWith(f.position)) &&
      (!f.paidOnly || r.dollars >= 1) &&
      (query === "" || normalizeName(r.name ?? "").includes(query)),
  );
}
