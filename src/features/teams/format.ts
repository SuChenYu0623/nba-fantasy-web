import { type CategoryKey, formatPct, formatStat } from "@/features/valuation/format";
import type { PerGame } from "./queries";

/** 隊名可能含中文與空白，路徑一律編碼；React Router 的 useParams 會解碼回原字串。 */
export const teamPath = (team: string) => `/teams/${encodeURIComponent(team)}`;

export type StatField = "pts" | "reb" | "ast" | "stl" | "blk" | "tov" | "tpm" | "fg_pct" | "ft_pct" | "tp_pct" | "dd_rate";

// 隊伍頁數據欄的順序（spec §5.3）；第二個值是對應的 11 類 key，用於標籤與勝率。
export const STAT_FIELDS: readonly [StatField, CategoryKey][] = [
  ["pts", "pts"], ["reb", "reb"], ["ast", "ast"], ["stl", "stl"], ["blk", "blk"], ["tov", "tov"], ["tpm", "tpm"],
  ["fg_pct", "fg_pct"], ["ft_pct", "ft_pct"], ["tp_pct", "tp_pct"], ["dd_rate", "dd"],
];

/** 球員列的 dd_rate 是雙十機率（百分比）；加總列（sum）的 dd_rate 是預期雙十人次（數字）。 */
export function formatField(line: PerGame, field: StatField, sum = false): string {
  if (field === "fg_pct" || field === "ft_pct" || field === "tp_pct") return formatPct(line[field]);
  if (field === "dd_rate" && !sum) return formatPct(line.dd_rate);
  return formatStat(line[field]);
}
