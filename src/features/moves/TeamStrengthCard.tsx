import { CATEGORY_LABELS, formatPct } from "@/features/valuation/format";
import { rateBackground } from "./format";
import type { Moves } from "./queries";

export function TeamStrengthCard({ run }: { run: Moves["run"] }) {
  const title = `${run.team}戰力`;
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <p>
        <span className="text-4xl font-semibold tabular-nums">{run.expected_wins.toFixed(2)}</span>
        <span className="text-muted-foreground"> / 11 每週預期勝類數</span>
      </p>
      <dl className="grid grid-cols-11 gap-1 text-sm">
        {CATEGORY_LABELS.map(([key, label]) => (
          <div key={key} className="rounded px-2 py-1" style={{ backgroundColor: rateBackground(run.category_rates[key]) }}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{formatPct(run.category_rates[key])}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
