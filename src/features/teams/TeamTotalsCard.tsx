import { categoryLabel, rateBackground } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatPct } from "@/features/valuation/format";
import { formatField, STAT_FIELDS } from "./format";
import type { PerGame, TeamDetail } from "./queries";

const HEADERS = ["", ...STAT_FIELDS.map(([, key]) => categoryLabel(key))];

// rates 為 null（沒有 moves run，或實際模式）時勝率格顯示「—」、不上色。weeks 只在實際模式傳入。
export function TeamTotalsCard({ lines, rates, weeks }: {
  lines: { per_game: PerGame; weekly: PerGame };
  rates: TeamDetail["category_rates"];
  weeks?: number;
}) {
  return (
    <section aria-label="整隊" className="space-y-2">
      <h2 className="font-semibold">整隊</h2>
      <SimpleTable label="整隊" headers={HEADERS}>
        <tr className="border-b">
          <Td>每週總量</Td>
          {STAT_FIELDS.map(([field]) => <Td key={field}>{formatField(lines.weekly, field, true)}</Td>)}
        </tr>
        <tr className="border-b">
          <Td>場均加總</Td>
          {STAT_FIELDS.map(([field]) => <Td key={field}>{formatField(lines.per_game, field, true)}</Td>)}
        </tr>
        <tr className="border-b">
          <Td>勝率</Td>
          {STAT_FIELDS.map(([field, key]) => (
            <td
              key={field}
              className="px-2 py-1 tabular-nums"
              style={{ backgroundColor: rates ? rateBackground(rates[key]) : undefined }}
            >
              {rates ? formatPct(rates[key]) : "—"}
            </td>
          ))}
        </tr>
      </SimpleTable>
      {weeks !== undefined && <p className="text-xs text-muted-foreground">每週總量為開季以來 {weeks} 週的平均</p>}
    </section>
  );
}
