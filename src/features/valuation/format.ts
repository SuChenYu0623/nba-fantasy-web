export const CATEGORY_LABELS = [
  ["fg_pct", "FG%"], ["ft_pct", "FT%"], ["tpm", "3PTM"], ["tp_pct", "3P%"], ["pts", "PTS"], ["reb", "REB"],
  ["ast", "AST"], ["stl", "ST"], ["blk", "BLK"], ["tov", "TO"], ["dd", "DD"],
] as const;

export type CategoryKey = (typeof CATEGORY_LABELS)[number][0];

export function seasonLabel(season: number): string {
  return `${season - 1}-${String(season).slice(-2)}`;
}

export function methodLabel(method: "g" | "z"): string {
  return method === "g" ? "G-score" : "Z-score";
}

export const formatDollars = (d: number) => `$${Math.round(d)}`;
export const formatScore = (s: number) => s.toFixed(2);
export const formatStat = (v: number) => v.toFixed(1);
export const formatPct = (p: number | null) => (p === null ? "—" : `${(p * 100).toFixed(1)}%`);

const SCORE_CAP = 3;
const MAX_ALPHA = 0.6;

export function scoreBackground(s: number): string {
  if (s === 0) return "transparent";
  const alpha = Math.round((Math.min(Math.abs(s), SCORE_CAP) / SCORE_CAP) * MAX_ALPHA * 100) / 100;
  return s > 0 ? `rgba(22, 163, 74, ${alpha})` : `rgba(220, 38, 38, ${alpha})`;
}
