import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS, formatDollars, formatPct, formatScore, formatStat, scoreBackground } from "./format";
import { type PlayerDetail, usePlayerDetail, type View } from "./queries";
import { ValueTrend } from "./ValueTrend";

export function PlayerDrawer({ playerId, season, view, onClose }: {
  playerId: string | null;
  season: number | undefined;
  view: View | undefined;
  onClose: () => void;
}) {
  // 關閉動畫期間 playerId 已是 null；保留最後一位，避免骨架畫面閃現。
  const [shownId, setShownId] = useState(playerId);
  if (playerId !== null && playerId !== shownId) setShownId(playerId);
  const { data, error, isPending } = usePlayerDetail(shownId, season, view);

  return (
    <Sheet open={playerId !== null} onOpenChange={(open) => !open && onClose()} modal={false}>
      <SheetContent className="w-[420px] overflow-y-auto sm:max-w-[420px]" onInteractOutside={(e) => e.preventDefault()}>
        {error ? (
          <>
            <SheetHeader>
              <SheetTitle>球員詳細</SheetTitle>
              <SheetDescription className="sr-only">載入球員資料失敗</SheetDescription>
            </SheetHeader>
            <div role="alert" className="m-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
              {error.message}
            </div>
          </>
        ) : isPending || !data ? (
          <div className="space-y-3 p-4" role="status" aria-label="載入中">
            <SheetHeader>
              <SheetTitle>載入中</SheetTitle>
              <SheetDescription className="sr-only">正在載入球員資料</SheetDescription>
            </SheetHeader>
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}
          </div>
        ) : (
          <Detail detail={data} season={season} view={view} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ detail, season, view }: { detail: PlayerDetail; season: number | undefined; view: View | undefined }) {
  const { valuation: v, projection: p } = detail;
  const g = p.per_game;
  const counting: [string, number][] = [
    ["PTS", g.pts], ["REB", g.reb], ["AST", g.ast], ["ST", g.stl], ["BLK", g.blk], ["TO", g.tov], ["3PTM", g.tpm],
  ];
  const shooting: [string, number, number, number | null][] = [
    ["FG", g.fgm, g.fga, g.fg_pct], ["FT", g.ftm, g.fta, g.ft_pct], ["3P", g.tpm, g.tpa, g.tp_pct],
  ];

  return (
    <div className="space-y-5 p-4 text-sm">
      <SheetHeader className="p-0">
        <SheetTitle>{v.name ?? v.player_id}</SheetTitle>
        <SheetDescription>
          {v.team ?? "—"} · {v.position ?? "—"} · 整季排名 {v.rank} · {formatDollars(v.dollars)}
        </SheetDescription>
      </SheetHeader>

      <section>
        <h3 className="mb-1 font-medium">預測</h3>
        <p>
          每場 {formatStat(p.minutes)} 分鐘 · {view === "inseason" ? "剩餘 " : ""}{Math.round(p.games)} 場
          {p.adjusted ? "（已人工調整）" : ""}
        </p>
      </section>

      {view === "inseason" && <ValueTrend playerId={v.player_id} season={season} />}

      <section>
        <h3 className="mb-1 font-medium">每場數據</h3>
        <dl className="grid grid-cols-4 gap-x-3 gap-y-1">
          {counting.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatStat(value)}</dd>
            </div>
          ))}
          <div>
            <dt className="text-muted-foreground">DD 機率</dt>
            <dd className="tabular-nums">{formatPct(g.dd_rate)}</dd>
          </div>
        </dl>
        <table className="mt-3 w-full">
          <thead>
            <tr className="text-muted-foreground"><th className="text-left font-normal">命中</th><th className="text-left font-normal">投進 / 出手</th><th className="text-left font-normal">命中率</th></tr>
          </thead>
          <tbody>
            {shooting.map(([label, made, attempts, pct]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="tabular-nums">{`${formatStat(made)} / ${formatStat(attempts)}`}</td>
                <td className="tabular-nums">{formatPct(pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h3 className="mb-1 font-medium">11 類分數（總分 {formatScore(v.total)}）</h3>
        <dl className="grid grid-cols-4 gap-1">
          {CATEGORY_LABELS.map(([key, label]) => (
            <div key={key} className="rounded px-2 py-1" style={{ backgroundColor: scoreBackground(v.categories[key]) }}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatScore(v.categories[key])}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
