import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDollars } from "./format";
import { usePlayerHistory } from "./queries";

const chartConfig = { dollars: { label: "金額", color: "var(--chart-2)" } } satisfies ChartConfig;

export function ValueTrend({ playerId, season }: { playerId: string; season: number | undefined }) {
  const { data, error } = usePlayerHistory(playerId, season);

  return (
    <section>
      <h3 className="mb-1 font-medium">估值走勢</h3>
      {error ? (
        <p role="alert" className="text-destructive">{error.message}</p>
      ) : !data ? (
        <Skeleton className="h-40 w-full" />
      ) : data.length < 2 ? (
        <p className="text-muted-foreground">資料累積中</p>
      ) : (
        <figure aria-label="估值走勢圖">
          <ChartContainer config={chartConfig} className="h-40 w-full">
            <LineChart data={data} margin={{ left: 0, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="as_of" tickLine={false} axisLine={false} tickFormatter={(d: string) => d.slice(5)} />
              <YAxis width={40} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatDollars(v)} />
              <ChartTooltip content={<ChartTooltipContent formatter={(v) => formatDollars(Number(v))} />} />
              <Line dataKey="dollars" type="monotone" stroke="var(--color-dollars)" strokeWidth={2} />
            </LineChart>
          </ChartContainer>
        </figure>
      )}
    </section>
  );
}
