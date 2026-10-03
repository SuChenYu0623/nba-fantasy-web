import { Navigate } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { teamPath } from "./format";
import { useTeams } from "./queries";

/** /teams：導向我的隊；名單沒有標記我的隊時導向第一隊（API 在名單為空時回 404，清單不會是空的）。 */
export function TeamsRedirect() {
  const { data, error } = useTeams();
  if (error) {
    return (
      <div role="alert" className="m-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
        {error.message}
      </div>
    );
  }
  if (!data) {
    return (
      <div className="p-4" role="status" aria-label="載入中">
        <Skeleton className="h-6 w-full" />
      </div>
    );
  }
  const team = (data.find((t) => t.is_mine) ?? data[0]).team;
  return <Navigate to={teamPath(team)} replace />;
}
