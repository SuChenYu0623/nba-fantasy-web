import type { PlayerRef } from "./queries";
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

// 復出日是 YYYY-MM-DD 的日曆日期，用字串切割而非 new Date()，避免時區讓日期差一天。OFS 不顯示復出日。
export function injuryLabel({ status, return_date }: NonNullable<PlayerRef["injury"]>): string {
  if (status === "OFS" || return_date === null) return status;
  const [, month, day] = return_date.split("-");
  return `${status}・${Number(month)}/${Number(day)}`;
}

export const isStale = (runAt: string, now: number) => now - Date.parse(runAt) > STALE_MS;
