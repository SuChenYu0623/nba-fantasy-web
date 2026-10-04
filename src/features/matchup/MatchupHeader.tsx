import { Notice } from "@/features/moves/MovesHeader";
import { cn } from "@/lib/utils";
import { formatWinProb, winTone } from "./format";
import type { Matchup } from "./queries";

// 季後賽對手未定（opponent 為 null）時以一句話取代對手與本週勝率。
// 有對手但 win_prob 為 null（分析端以新版重跑前的 run）時顯示「本週勝率 —」、不上色。
export function MatchupHeader({ matchup: m }: { matchup: Matchup }) {
  const { run } = m;
  return (
    <section aria-label="對戰摘要" className="space-y-2">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{`第 ${run.week} 週（${run.week_start} – ${run.week_end}）`}</span>
        {" · "}
        <span>{`計算 ${new Date(run.run_at).toLocaleString()}`}</span>
      </p>
      {m.opponent === null ? (
        <p className="font-semibold">季後賽對手未定</p>
      ) : (
        <p className="flex items-baseline gap-3">
          <span className="font-semibold">{`對手 ${m.opponent}`}</span>
          <span className={cn("text-4xl font-semibold tabular-nums", winTone(m.win_prob))}>
            {`本週勝率 ${formatWinProb(m.win_prob)}`}
          </span>
        </p>
      )}
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
    </section>
  );
}
