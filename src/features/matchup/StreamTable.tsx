import { categoryLabel } from "@/features/moves/format";
import { PlayerName } from "@/features/moves/PlayerName";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatWinChange } from "./format";
import type { Matchup } from "./queries";

const HEADERS = ["簽", "丟", "剩餘場數", "本週勝率", "改善最多", "變差最多"];

// 有傳 onTry 才顯示「試算」欄，按下帶入該列的丟與簽。
// 「本週勝率」欄為簽人後本週勝率的變化 ΔW（API 的 delta），以百分點顯示。
export function StreamTable({ rows, onSelect, onTry }: {
  rows: Matchup["streams"];
  onSelect?: (playerId: string) => void;
  onTry?: (drop: string, add: string) => void;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Streaming 建議" headers={onTry ? [...HEADERS, "試算"] : HEADERS}>
      {rows.map((s) => (
        <tr key={s.rank} className="border-b">
          <Td><PlayerName player={s.add} onSelect={onSelect} showInjury /></Td>
          <Td><PlayerName player={s.drop} onSelect={onSelect} /></Td>
          <Td>{s.add_games}</Td>
          <Td>{formatWinChange(s.delta)}</Td>
          <Td>{categoryLabel(s.gain_cat)}</Td>
          <Td>{categoryLabel(s.loss_cat)}</Td>
          {onTry && (
            <Td>
              <button
                type="button"
                className="rounded-md border px-2 hover:bg-muted"
                onClick={() => onTry(s.drop.player_id, s.add.player_id)}
              >
                試算
              </button>
            </Td>
          )}
        </tr>
      ))}
    </SimpleTable>
  );
}
