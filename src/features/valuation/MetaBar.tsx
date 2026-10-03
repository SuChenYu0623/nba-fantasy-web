import { methodLabel, seasonLabel } from "./format";
import type { ValuationList } from "./queries";

export function MetaBar({ meta }: { meta: ValuationList["meta"] }) {
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">{seasonLabel(meta.season)} 季</span>
      {meta.as_of && <>{" · "}快照 {meta.as_of}</>}
      {" · "}方法 {methodLabel(meta.method)}
      {" · "}產出 {new Date(meta.generated_at).toLocaleString()}
      {" · "}<code>{meta.params_hash}</code>
      {" · "}{meta.paid_count} 人 ≥ $1 · 共 {meta.player_count} 人
    </p>
  );
}
