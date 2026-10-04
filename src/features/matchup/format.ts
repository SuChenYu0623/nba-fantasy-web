import { formatPct, formatStat } from "@/features/valuation/format";

/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));

const PCT_CATEGORIES = new Set(["fg_pct", "ft_pct", "tp_pct"]);

/** 類別數量：命中率類是 0–1 的比例（0.478 → "47.8%"，用 formatPct），計數類為總量；null（沒有出手）為「—」。 */
export function formatAmount(category: string, v: number | null): string {
  if (v === null) return "—";
  return PCT_CATEGORIES.has(category) ? formatPct(v) : formatStat(v);
}

const WEEKDAYS = "日一二三四五六";

/** "2026-11-02" → "11/2（一）"。以 UTC 解析，避免本地時區把日期移一天。 */
export function dayLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEKDAYS[d.getUTCDay()]}）`;
}

/** 當天沒比賽（或 IL）時 slots 沒有該日，留空；BN 顯示「板凳」；其他位置原樣。 */
export const slotLabel = (slot: string | undefined) => (slot === undefined ? "" : slot === "BN" ? "板凳" : slot);
