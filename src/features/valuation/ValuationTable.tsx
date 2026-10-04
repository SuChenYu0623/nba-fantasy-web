import {
  createColumnHelper, createSortedRowModel, rowSortingFeature, tableFeatures, useTable,
  type OnChangeFn, type Row, type SortingState,
} from "@tanstack/react-table";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, formatDollars, formatScore, formatStat, scoreBackground } from "./format";
import type { Valuation } from "./queries";

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });
const helper = createColumnHelper<typeof features, Valuation>();

const textSort = (a: Row<typeof features, Valuation>, b: Row<typeof features, Valuation>, id: string) =>
  a.getValue<string>(id).localeCompare(b.getValue<string>(id));

const scoreCell = (value: number) => (
  <span className="block px-2 py-1 tabular-nums" style={{ backgroundColor: scoreBackground(value) }}>
    {formatScore(value)}
  </span>
);

const roundOrDash = (v: number | null) => (v === null ? "—" : Math.round(v));

function leadingColumns(dollarsHeader: string, markOwner: boolean) {
  return helper.columns([
    helper.accessor("rank", { header: "整季排名" }),
    // null（舊資料沒有每場價值）轉成 undefined，sortUndefined: "last" 讓它在升冪與降冪都排最後。
    helper.accessor((r) => r.per_game_rank ?? undefined, {
      id: "per_game_rank",
      header: "每場排名",
      sortUndefined: "last",
      cell: (c) => c.getValue() ?? "—",
    }),
    helper.accessor((r) => r.name ?? r.player_id, {
      id: "name",
      header: "球員",
      sortFn: textSort,
      cell: (c) => (
        <>
          {c.getValue()}
          {markOwner && c.row.original.fantasy_team !== null && (
            <span className="ml-2 text-xs text-muted-foreground">{c.row.original.fantasy_team}</span>
          )}
        </>
      ),
    }),
    helper.accessor((r) => r.team ?? "", { id: "team", header: "隊", sortFn: textSort, cell: (c) => c.getValue() || "—" }),
    helper.accessor((r) => r.position ?? "", { id: "position", header: "位置", sortFn: textSort, cell: (c) => c.getValue() || "—" }),
    helper.accessor("dollars", { header: dollarsHeader, cell: (c) => formatDollars(c.getValue()) }),
    helper.accessor("total", { header: "總分", cell: (c) => formatScore(c.getValue()) }),
    ...CATEGORY_LABELS.map(([key, label]) =>
      helper.accessor((r) => r.categories[key], { id: key, header: label, cell: (c) => scoreCell(c.getValue()) }),
    ),
    helper.accessor((r) => r.minutes, {
      id: "minutes",
      header: "分鐘",
      cell: (c) =>
        c.getValue() === null ? "—" : (
          <span title={c.row.original.adjusted ? "已人工調整" : undefined}>
            {formatStat(c.getValue()!)}
            {c.row.original.adjusted ? " ✎" : ""}
          </span>
        ),
    }),
  ]);
}

const preseasonColumns = (markOwner: boolean) => helper.columns([
  ...leadingColumns("金額", markOwner),
  helper.accessor((r) => r.games, { id: "games", header: "場數", cell: (c) => roundOrDash(c.getValue()) }),
]);

// 季中 API 的 games 即剩餘場數，因此以「已出賽」「剩餘場數」取代「場數」；沿用 id "games" 讓排序狀態在切換後仍有效。
const inseasonColumns = (markOwner: boolean) => helper.columns([
  ...leadingColumns("剩餘金額", markOwner),
  helper.accessor((r) => r.games_played, { id: "games_played", header: "已出賽", cell: (c) => roundOrDash(c.getValue()) }),
  helper.accessor((r) => r.games_remaining, { id: "games", header: "剩餘場數", cell: (c) => roundOrDash(c.getValue()) }),
]);

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

export function ValuationTable({ rows, inseason, markOwner, sorting, onSortingChange, selectedId, onSelect }: {
  rows: Valuation[];
  inseason: boolean;
  markOwner: boolean;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  selectedId: string | null;
  onSelect: (playerId: string) => void;
}) {
  const columns = useMemo(
    () => (inseason ? inseasonColumns(markOwner) : preseasonColumns(markOwner)),
    [inseason, markOwner],
  );
  const table = useTable({
    features,
    columns,
    data: rows,
    state: { sorting },
    onSortingChange,
    enableSortingRemoval: false,
  });

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              return (
                <th
                  key={header.id}
                  aria-sort={sorted ? ARIA_SORT[sorted] : "none"}
                  className="sticky top-0 z-10 whitespace-nowrap bg-background shadow-[inset_0_-1px_0_var(--border)] px-2 py-2 text-left font-medium"
                >
                  <button type="button" className="flex items-center gap-1" onClick={header.column.getToggleSortingHandler()}>
                    <table.FlexRender header={header} />
                    <span aria-hidden>{sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}</span>
                  </button>
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody data-testid="valuation-body">
        {table.getRowModel().rows.map((row) => (
          <tr
            key={row.id}
            onClick={() => onSelect(row.original.player_id)}
            className={cn(
              "cursor-pointer border-b hover:bg-muted/60",
              markOwner && row.original.fantasy_team !== null && (row.original.is_mine ? "bg-sky-50 dark:bg-sky-950" : "bg-muted"),
              row.original.dollars < 1 && "opacity-50",
              row.original.player_id === selectedId && "bg-muted",
            )}
          >
            {row.getAllCells().map((cell) => (
              <td key={cell.id} className="whitespace-nowrap px-2 py-1 tabular-nums">
                <table.FlexRender cell={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
