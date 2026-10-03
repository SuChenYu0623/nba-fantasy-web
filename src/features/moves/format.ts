import { CATEGORY_LABELS, scoreBackground } from "@/features/valuation/format";

// 勝率以 0.5 為中心；0.5 ± 0.3 對應分數配色的 ±3 上限。
const RATE_TO_SCORE = 10;
const STALE_MS = 2 * 24 * 60 * 60 * 1000;

export const rateBackground = (rate: number) => scoreBackground((rate - 0.5) * RATE_TO_SCORE);

export const categoryLabel = (key: string | null) =>
  key === null ? "—" : (CATEGORY_LABELS.find(([k]) => k === key)?.[1] ?? key);

export function formatDelta(d: number): string {
  const r = Number(d.toFixed(2));
  return `${r > 0 ? "+" : ""}${r.toFixed(2)}`;
}

export function formatDollarDiff(d: number): string {
  const r = Math.round(d);
  return r > 0 ? `+$${r}` : r < 0 ? `-$${-r}` : "$0";
}

export const isStale = (runAt: string, now: number) => now - Date.parse(runAt) > STALE_MS;
