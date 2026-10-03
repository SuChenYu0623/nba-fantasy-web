import { PlayerName } from "./PlayerName";
import type { Moves } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

export function MissingList({ rows, onSelect }: { rows: Moves["missing"]; onSelect: (playerId: string) => void }) {
  return (
    <SimpleTable label="找不到預測的球員" headers={["球員", "所屬隊"]}>
      {rows.map((m) => (
        <tr key={m.player.player_id} className="border-b">
          <Td><PlayerName player={m.player} onSelect={onSelect} /></Td>
          <Td>{m.team}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
