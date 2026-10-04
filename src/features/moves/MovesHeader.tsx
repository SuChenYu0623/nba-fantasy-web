import { type ReactNode, useState } from "react";
import { seasonLabel } from "@/features/valuation/format";
import { isStale } from "./format";
import type { Moves } from "./queries";

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-yellow-500/50 bg-yellow-500/10 px-3 py-2 text-sm">{children}</p>;
}

export function MovesHeader({ run }: { run: Moves["run"] }) {
  const [now] = useState(() => Date.now());
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{seasonLabel(run.season)} 季</span>
        {" · "}來源 {run.source}
        {" · "}計算 {new Date(run.run_at).toLocaleString()}
        {" · "}k = {run.variance_scale}
      </p>
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
      {isStale(run.run_at, now) && <Notice>建議可能過時</Notice>}
    </div>
  );
}
