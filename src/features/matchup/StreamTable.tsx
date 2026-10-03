import { categoryLabel, formatDelta } from "@/features/moves/format";
import { PlayerName } from "@/features/moves/PlayerName";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import type { Matchup } from "./queries";

const HEADERS = ["簽", "丟", "剩餘場數", "ΔE", "改善最多", "變差最多"];

export function StreamTable({ rows, onSelect }: { rows: Matchup["streams"]; onSelect?: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Streaming 建議" headers={HEADERS}>
      {rows.map((s) => (
        <tr key={s.rank} className="border-b">
          <Td><PlayerName player={s.add} onSelect={onSelect} /></Td>
          <Td><PlayerName player={s.drop} onSelect={onSelect} /></Td>
          <Td>{s.add_games}</Td>
          <Td>{formatDelta(s.delta)}</Td>
          <Td>{categoryLabel(s.gain_cat)}</Td>
          <Td>{categoryLabel(s.loss_cat)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
