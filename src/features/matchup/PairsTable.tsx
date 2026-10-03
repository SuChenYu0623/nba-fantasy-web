import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatWins } from "./format";
import type { Matchup } from "./queries";

// 依 API 順序；對手未定的隊 API 不列，全部未定時為空。
export function PairsTable({ pairs }: { pairs: Matchup["pairs"] }) {
  if (pairs.length === 0) return <p className="text-sm text-muted-foreground">沒有已確定的對戰</p>;
  return (
    <SimpleTable label="本週對戰總覽" headers={["對戰", "預期勝類數"]}>
      {pairs.map((p) => (
        <tr key={p.team_a} className="border-b">
          <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
          <Td>{`${formatWins(p.expected_wins_a)} : ${formatWins(p.expected_wins_b)}`}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
