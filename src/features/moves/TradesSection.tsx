import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categoryLabel, formatDelta, formatDollarDiff } from "./format";
import { PlayerList, PlayerName } from "./PlayerName";
import type { Moves, TradeMove } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

const HEADERS = ["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"];

type TradeTableProps = { label: string; rows: TradeMove[]; empty: string; onSelect?: (playerId: string) => void };

function TradeTable({ label, rows, empty, onSelect }: TradeTableProps) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <SimpleTable label={label} headers={HEADERS}>
      {rows.map((t) => (
        <tr key={t.rank} className="border-b">
          <Td>{t.team}</Td>
          <Td><PlayerList players={t.give} onSelect={onSelect} /></Td>
          <Td><PlayerList players={t.get} onSelect={onSelect} showInjury /></Td>
          <Td>{t.fill ? <PlayerName player={t.fill} onSelect={onSelect} showInjury /> : "—"}</Td>
          <Td>{t.drop ? <PlayerName player={t.drop} onSelect={onSelect} /> : "—"}</Td>
          <Td>{formatDelta(t.delta)}</Td>
          <Td>{t.opp_delta === null ? "—" : formatDelta(t.opp_delta)}</Td>
          <Td>{categoryLabel(t.gain_cat)}</Td>
          <Td>{categoryLabel(t.loss_cat)}</Td>
          <Td>{formatDollarDiff(t.dollar_diff)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}

export function TradesSection({ trades, onSelect }: { trades: Moves["trades"]; onSelect?: (playerId: string) => void }) {
  return (
    <Tabs defaultValue="win_win">
      <TabsList>
        <TabsTrigger value="win_win">雙贏</TabsTrigger>
        <TabsTrigger value="near_even">接近等值（≤ +$5）</TabsTrigger>
      </TabsList>
      <TabsContent value="win_win">
        <TradeTable label="交易建議（雙贏）" rows={trades.win_win} empty="沒有雙贏的交易" onSelect={onSelect} />
      </TabsContent>
      <TabsContent value="near_even">
        <TradeTable label="交易建議（接近等值）" rows={trades.near_even} empty="沒有建議" onSelect={onSelect} />
      </TabsContent>
    </Tabs>
  );
}
