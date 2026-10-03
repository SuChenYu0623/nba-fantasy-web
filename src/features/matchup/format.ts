import { formatPct, formatStat } from "@/features/valuation/format";

/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));

const PCT_CATEGORIES = new Set(["fg_pct", "ft_pct", "tp_pct"]);

/** 類別數量：命中率類是 0–1 的比例（0.478 → "47.8%"，用 formatPct），計數類為總量；null（沒有出手）為「—」。 */
export function formatAmount(category: string, v: number | null): string {
  if (v === null) return "—";
  return PCT_CATEGORIES.has(category) ? formatPct(v) : formatStat(v);
}
