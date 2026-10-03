import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { CategoryTable } from "./CategoryTable";
import { MatchupHeader } from "./MatchupHeader";
import { useMatchup } from "./queries";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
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

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => setSearchParams({ team })} />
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
          <Section title="類別">
            <CategoryTable rows={data.categories} />
          </Section>
        </>
      )}
    </div>
  );
}
