import { categoryLabel, rateBackground } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatPct } from "@/features/valuation/format";
import { formatAmount } from "./format";
import type { Matchup } from "./queries";

const HEADERS = ["類別", "我方目前", "我方預估", "對手目前", "對手預估", "勝率", "標籤"];

// 對手未定時 opponent 與 win_prob 為 null：對手兩欄與勝率顯示「—」、不上色。
// 標籤（領先／拉鋸／落後）由 API 依勝率給；勝率為 null 時 label 也是 null，留空。
export function CategoryTable({ rows }: { rows: Matchup["categories"] }) {
  return (
    <SimpleTable label="類別" headers={HEADERS}>
      {rows.map((c) => (
        <tr key={c.category} className="border-b">
          <Td>{categoryLabel(c.category)}</Td>
          <Td>{formatAmount(c.category, c.mine.actual)}</Td>
          <Td>{formatAmount(c.category, c.mine.projected)}</Td>
          <Td>{c.opponent ? formatAmount(c.category, c.opponent.actual) : "—"}</Td>
          <Td>{c.opponent ? formatAmount(c.category, c.opponent.projected) : "—"}</Td>
          <td
            className="px-2 py-1 align-top tabular-nums"
            style={{ backgroundColor: c.win_prob === null ? undefined : rateBackground(c.win_prob) }}
          >
            {formatPct(c.win_prob)}
          </td>
          <Td>{c.label ?? ""}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
