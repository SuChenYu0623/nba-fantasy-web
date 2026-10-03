import { PlayerName } from "./PlayerName";
import type { Moves } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

export function MissingList({ rows }: { rows: Moves["missing"] }) {
  return (
    <SimpleTable label="找不到預測的球員" headers={["球員", "所屬隊"]}>
      {rows.map((m) => (
        <tr key={m.player.player_id} className="border-b">
          <Td><PlayerName player={m.player} /></Td>
          <Td>{m.team}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
