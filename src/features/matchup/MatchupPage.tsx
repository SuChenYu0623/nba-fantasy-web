import { type ReactNode, type Ref, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { CategoryTable } from "./CategoryTable";
import { LineupTable } from "./LineupTable";
import { MatchupHeader } from "./MatchupHeader";
import { PairsTable } from "./PairsTable";
import { useMatchup } from "./queries";
import { StreamTable } from "./StreamTable";
import { SwapPanel } from "./SwapPanel";

function Section({ title, children, sectionRef }: {
  title: string;
  children: ReactNode;
  sectionRef?: Ref<HTMLElement>;
}) {
  return (
    <section ref={sectionRef} className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MatchupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMatchup(urlTeam);
  const season = data?.run.season;
  // 詳細面板同交易建議頁：季別取本次對戰的季，檢視取 API 對該季的預設（有快照為季中）。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 檢視未知前不開面板，避免先用錯的檢視取資料。
  const onSelect = meta ? setSelectedId : undefined;
  const [swapDrop, setSwapDrop] = useState<string | null>(null);
  const [swapAdd, setSwapAdd] = useState<string | null>(null);
  const swapRef = useRef<HTMLElement>(null);
  // 重新抓取後轉為今日無建議時，換人試算區塊會收起；清空選擇，建議恢復時才不會拿舊的人自動試算。
  if (data?.unavailable_reason != null && (swapDrop !== null || swapAdd !== null)) {
    setSwapDrop(null);
    setSwapAdd(null);
  }

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => {
            setSelectedId(null);
            setSwapDrop(null);
            setSwapAdd(null);
            setSearchParams({ team });
          }} />
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : !data ? (
        <div className="space-y-2" role="status" aria-label="載入中">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
        </div>
      ) : (
        <>
          <MatchupHeader matchup={data} />
          {/* 抓不到 Yahoo 比分的日子不出任何建議（yahoo score spec §5.5），只留摘要與總覽。 */}
          {data.unavailable_reason === null && (
            <>
              <Section title="類別">
                <CategoryTable rows={data.categories} />
              </Section>
              <Section title="每日先發">
                <LineupTable lineup={data.lineup} onSelect={onSelect} />
              </Section>
              <Section title="Streaming 建議">
                <StreamTable
                  rows={data.streams}
                  onSelect={onSelect}
                  onTry={data.opponent === null ? undefined : (drop, add) => {
                    // 丟的人不在可選名單（例如已進 IL）時不動試算區塊，免得選單停在不存在的值。
                    if (!data.lineup.players.some((p) => !p.on_il && p.player.player_id === drop)) return;
                    setSwapDrop(drop);
                    setSwapAdd(add);
                    swapRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                />
                {/* 本週已用次數無從得知（spec §4.4），只提示上限。 */}
                <p className="text-xs text-muted-foreground">每週簽約上限 5 次</p>
              </Section>
              {/* 對手未定時 API 一定回 404，不顯示。 */}
              {data.opponent !== null && (
                <Section title="換人試算" sectionRef={swapRef}>
                  <SwapPanel
                    team={data.run.team}
                    players={data.lineup.players}
                    drop={swapDrop}
                    add={swapAdd}
                    onDropChange={(drop) => {
                      setSwapDrop(drop);
                      setSwapAdd(null);
                    }}
                    onAddChange={setSwapAdd}
                  />
                </Section>
              )}
            </>
          )}
          <Section title="本週對戰總覽">
            <PairsTable pairs={data.pairs} />
          </Section>
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
