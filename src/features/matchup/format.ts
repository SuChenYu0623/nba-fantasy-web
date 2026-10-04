import { formatPct, formatStat } from "@/features/valuation/format";

/** 0–1 的機率換成整數百分比（0.57 → 57）。顯示、配色、粗體都以這個值判斷，畫面上同為 50% 的不會一邊上色。 */
export const percent = (p: number) => Math.round(p * 100);

/** 本週勝率取整數（勝率 spec §5：0.57 → "57%"）；null（對手未定、或分析端尚未算出）為「—」。 */
export const formatWinProb = (p: number | null) => (p === null ? "—" : `${percent(p)}%`);

/** 本週勝率的文字顏色：顯示值 > 50% 綠、< 50% 紅、＝ 50% 或 null 不上色（與 rateBackground 同色系）。 */
export function winTone(p: number | null): "text-green-600" | "text-red-600" | "" {
  if (p === null || percent(p) === 50) return "";
  return percent(p) > 50 ? "text-green-600" : "text-red-600";
}

/** Streaming 的本週勝率變化 ΔW（0–1）：百分點、一位小數、帶正負號（勝率 spec §5：0.032 → "+3.2%"）。 */
export const formatWinChange = (d: number) => `${d > 0 ? "+" : ""}${formatPct(d)}`;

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
