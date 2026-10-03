import type { SortingState } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterBar } from "./FilterBar";
import { applyFilters, DEFAULT_FILTERS } from "./filters";
import { MetaBar } from "./MetaBar";
import { PlayerDrawer } from "./PlayerDrawer";
import { type Valuation, type View, useValuations } from "./queries";
import { ValuationTable } from "./ValuationTable";
import { ViewToggle } from "./ViewToggle";

const EMPTY: Valuation[] = [];
const DEFAULT_SORTING: SortingState = [{ id: "dollars", desc: true }];

const parseView = (v: string | null): View | undefined => (v === "preseason" || v === "inseason" ? v : undefined);

export function ValuationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlView = parseView(searchParams.get("view"));
  const { data, error, isPending } = useValuations(urlView);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sorting, setSorting] = useState(DEFAULT_SORTING);
  // 兩個檢視的欄位不同（已出賽只在季中）；資料換檢視時排序回預設，避免指向不存在的欄位。
  const dataView = data?.meta.view;
  const [sortedView, setSortedView] = useState(dataView);
  if (dataView !== sortedView) {
    setSortedView(dataView);
    setSorting(DEFAULT_SORTING);
  }
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows = useMemo(() => (data ? applyFilters(data.players, filters) : EMPTY), [data, filters]);

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">球員估值</h1>
        <ViewToggle
          view={urlView ?? data?.meta.view}
          hasInseason={data?.meta.has_inseason}
          onChange={(view) => setSearchParams({ view })}
        />
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : (
        <>
          {data ? <MetaBar meta={data.meta} /> : <Skeleton className="h-5 w-96" />}
          <FilterBar value={filters} onChange={setFilters} />
          <div className="min-h-0 flex-1 overflow-auto rounded-md border">
            {isPending ? (
              <div className="space-y-2 p-3" role="status" aria-label="載入中">
                {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
              </div>
            ) : rows.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">沒有符合的球員</p>
            ) : (
              <ValuationTable
                rows={rows}
                inseason={data.meta.view === "inseason"}
                sorting={sorting}
                onSortingChange={setSorting}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            )}
          </div>
        </>
      )}
      <PlayerDrawer
        playerId={selectedId}
        season={data?.meta.season}
        view={data?.meta.view}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
