import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { teamPath } from "./format";
import { type Mode, ModeToggle } from "./ModeToggle";
import { type TeamDetail, useTeamDetail } from "./queries";
import { TeamSelect } from "./TeamSelect";
import { TeamTotalsCard } from "./TeamTotalsCard";

const parseMode = (m: string | null): Mode => (m === "actual" ? "actual" : "projection");

function TeamBody({ detail, mode }: { detail: TeamDetail; mode: Mode }) {
  if (mode === "projection") {
    return <TeamTotalsCard lines={detail.totals.projection} rates={detail.category_rates} />;
  }
  const actual = detail.totals.actual;
  // 實際模式：開季前（非 IL 球員都還沒出賽）API 回 null。
  if (actual === null) return <p className="text-sm text-muted-foreground">開季後才有</p>;
  return <TeamTotalsCard lines={actual} rates={null} weeks={actual.weeks} />;
}

export function TeamPage() {
  // 路由 /teams/:team 保證有值；React Router 已解碼（中文、空白）。
  const team = useParams().team!;
  const { search } = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = parseMode(searchParams.get("mode"));
  const { data, error } = useTeamDetail(team);

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-lg font-semibold">隊伍</h1>
        {/* 換隊時保留 ?mode= */}
        <TeamSelect value={team} onChange={(t) => navigate({ pathname: teamPath(t), search })} />
        <ModeToggle mode={mode} onChange={(m) => setSearchParams({ mode: m })} />
        {data && (
          <p className="text-sm">
            <span className="text-2xl font-semibold tabular-nums">{data.expected_wins?.toFixed(2) ?? "—"}</span>
            <span className="text-muted-foreground"> / 11 每週預期勝類數</span>
          </p>
        )}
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
        <TeamBody detail={data} mode={mode} />
      )}
    </div>
  );
}
