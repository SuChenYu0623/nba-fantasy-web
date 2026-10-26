import { categoryLabel, formatDelta } from "./format";
import { PlayerName } from "./PlayerName";
import type { Moves } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

export function WaiverTable({ rows, onSelect }: { rows: Moves["waiver"]; onSelect?: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Waiver 建議" headers={["撿", "丟", "ΔE", "改善最多", "變差最多"]}>
      {rows.map((w) => (
        <tr key={w.rank} className="border-b">
          <Td><PlayerName player={w.add} onSelect={onSelect} showInjury /></Td>
          <Td><PlayerName player={w.drop} onSelect={onSelect} /></Td>
          <Td>{formatDelta(w.delta)}</Td>
          <Td>{categoryLabel(w.gain_cat)}</Td>
          <Td>{categoryLabel(w.loss_cat)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
