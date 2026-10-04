import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { cn } from "@/lib/utils";
import { percent } from "./format";
import type { Matchup } from "./queries";

// 依 API 順序；對手未定、或分析端尚未算出本週勝率的組 API 不列，全部不列時為空。
// 領先 / 拉鋸 / 落後為 team_a 的類別數（API 的 groups_a）。
// 一律以 team_a 的角度：右邊 ＝ 100 − 左邊的整數（API 的 win_prob_b 即 1 − win_prob_a），避免各自四捨五入後相加 ≠ 100。
// 顯示值較高的一邊粗體；同為 50% 時都不粗體。
export function PairsTable({ pairs }: { pairs: Matchup["pairs"] }) {
  if (pairs.length === 0) return <p className="text-sm text-muted-foreground">沒有已確定的對戰</p>;
  return (
    <SimpleTable label="本週對戰總覽" headers={["對戰", "領先 / 拉鋸 / 落後", "本週勝率"]}>
      {pairs.map((p) => {
        const a = percent(p.win_prob_a);
        const b = 100 - a;
        return (
          <tr key={p.team_a} className="border-b">
            <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
            <Td>{`${p.groups_a.leading} / ${p.groups_a.tossup} / ${p.groups_a.trailing}`}</Td>
            <Td>
              <span className={cn(a > b && "font-semibold")}>{`${a}%`}</span>
              {" : "}
              <span className={cn(b > a && "font-semibold")}>{`${b}%`}</span>
            </Td>
          </tr>
        );
      })}
    </SimpleTable>
  );
}
