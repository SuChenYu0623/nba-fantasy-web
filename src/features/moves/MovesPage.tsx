import { type ReactNode, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { MissingList } from "./MissingList";
import { MovesHeader } from "./MovesHeader";
import { useMoves } from "./queries";
import { TeamStrengthCard } from "./TeamStrengthCard";
import { TradesSection } from "./TradesSection";
import { WaiverTable } from "./WaiverTable";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MovesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMoves(urlTeam);
  const season = data?.run.season;
  // 詳細面板預設季中、沒有快照則季前：取 API 對該季的預設檢視。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 檢視未知前不開面板，避免先用錯的檢視取資料。
  const onSelect = meta ? setSelectedId : undefined;

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">交易建議</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => {
            setSelectedId(null);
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
          <MovesHeader run={data.run} />
          <TeamStrengthCard run={data.run} />
          <Section title="Waiver 建議">
            <WaiverTable rows={data.waiver} onSelect={onSelect} />
          </Section>
          <Section title="交易建議">
            <TradesSection trades={data.trades} onSelect={onSelect} />
          </Section>
          {data.missing.length > 0 && (
            <Section title="找不到預測的球員">
              <MissingList rows={data.missing} />
            </Section>
          )}
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
