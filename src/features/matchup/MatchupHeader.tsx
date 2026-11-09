import { Notice } from "@/features/moves/MovesHeader";
import { cn } from "@/lib/utils";
import { formatWinProb, winTone } from "./format";
import type { Matchup } from "./queries";

// 三組類別數（API 依各類勝率分組；勝率為 null 的類別不計，相加可能小於 11）：數字綠、灰、紅。
function Groups({ groups: g }: { groups: NonNullable<Matchup["groups"]> }) {
  return (
    <p className="text-sm">
      {"領先 "}<span className="font-semibold text-green-600">{g.leading}</span>
      {" 類 · 拉鋸 "}<span className="font-semibold text-muted-foreground">{g.tossup}</span>
      {" 類 · 落後 "}<span className="font-semibold text-red-600">{g.trailing}</span>
      {" 類"}
    </p>
  );
}

// 季後賽對手未定（opponent 為 null）時以一句話取代對手、本週勝率與三組類別數。
// 有對手但 win_prob 為 null（分析端以新版重跑前的 run）時顯示「本週勝率 —」、不上色；三組類別數照常。
// 抓不到 Yahoo 比分（unavailable_reason 非 null）時，勝率的位置改成「今日無建議」，下一行為原因；API 此時不給 groups。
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
        <>
          <p className="flex items-baseline gap-3">
            <span className="font-semibold">{`對手 ${m.opponent}`}</span>
            {m.unavailable_reason === null ? (
              <span className={cn("text-4xl font-semibold tabular-nums", winTone(m.win_prob))}>
                {`本週勝率 ${formatWinProb(m.win_prob)}`}
              </span>
            ) : (
              <span className="text-4xl font-semibold">今日無建議</span>
            )}
          </p>
          {m.unavailable_reason !== null && <p className="text-sm">{m.unavailable_reason}</p>}
          {m.groups && <Groups groups={m.groups} />}
        </>
      )}
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
    </section>
  );
}
