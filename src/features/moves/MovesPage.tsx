import { Skeleton } from "@/components/ui/skeleton";
import { MovesHeader } from "./MovesHeader";
import { MyTeamCard } from "./MyTeamCard";
import { useMoves } from "./queries";

export function MovesPage() {
  const { data, error } = useMoves();

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <h1 className="text-lg font-semibold">交易建議</h1>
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
          <MyTeamCard run={data.run} />
        </>
      )}
    </div>
  );
}
