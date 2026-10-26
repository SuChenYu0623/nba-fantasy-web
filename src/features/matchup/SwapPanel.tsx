import { Skeleton } from "@/components/ui/skeleton";
import { categoryLabel, injuryLabel } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatWinChange, formatWinProb } from "./format";
import { type Matchup, type Swaps, useSwaps } from "./queries";

const SELECT = "h-8 rounded-md border bg-background px-2 text-sm disabled:opacity-50";
const HEADERS = ["類別", "原本勝率", "換後勝率", "變化"];

// 球員有 NBA 隊就接在名字後面加括號，沒有（自由球員常見）就省略括號，避免出現空的「（）」。
function addLabel({ add, delta }: Swaps["options"][number]) {
  const team = add.nba_team ? `（${add.nba_team}）` : "";
  const injury = add.injury ? `${team ? "" : " "}${injuryLabel(add.injury)}` : "";
  return `${add.name ?? add.player_id}${team}${injury} ${formatWinChange(delta)}`;
}

// 「丟掉」只列非 IL 球員（IL 球員不在先發陣容，API 也會拒絕）。選好丟掉的人才呼叫 API，
// 回應已含所有 FA 的結果，改選「簽入」直接用手上的資料切換，不再重取。
// 「簽入」的值不在選項內（例如從 Streaming 帶入的人不在試算名單）時停在預設選項、不顯示對照表。
export function SwapPanel({ team, players, drop, add, onDropChange, onAddChange }: {
  team: string | undefined;
  players: Matchup["lineup"]["players"];
  drop: string | null;
  add: string | null;
  onDropChange: (drop: string | null) => void;
  onAddChange: (add: string | null) => void;
}) {
  const { data, error, isPending } = useSwaps(team, drop);
  // 只在首次載入時顯示載入中；背景重取不閃骨架、不鎖選單。未選丟掉時查詢停用，isPending 也為 true，故要先確認 drop。
  const loading = drop !== null && isPending;
  const option = data?.options.find((o) => o.add.player_id === add);
  const baseline = new Map(data?.baseline.categories.map((c) => [c.category, c.win_prob]));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="丟掉"
          className={SELECT}
          value={drop ?? ""}
          onChange={(e) => onDropChange(e.target.value || null)}
        >
          <option value="">選擇要丟掉的球員</option>
          {players.filter((p) => !p.on_il).map((p) => (
            <option key={p.player.player_id} value={p.player.player_id}>{p.player.name ?? p.player.player_id}</option>
          ))}
        </select>
        <span aria-hidden="true">→</span>
        <select
          aria-label="簽入"
          className={SELECT}
          value={option ? add ?? "" : ""}
          disabled={!data || loading}
          onChange={(e) => onAddChange(e.target.value || null)}
        >
          <option value="">選擇要簽入的球員</option>
          {data?.options.map((o) => (
            <option key={o.add.player_id} value={o.add.player_id}>
              {addLabel(o)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="h-8 rounded-md border px-3 text-sm hover:bg-muted"
          onClick={() => {
            onDropChange(null);
            onAddChange(null);
          }}
        >
          清除
        </button>
      </div>
      {loading && <Skeleton className="h-6 w-64" />}
      {error && (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      )}
      {data && option && (
        <SimpleTable label="換人試算對照" headers={HEADERS}>
          {option.categories.map((c) => (
            <tr key={c.category} className="border-b">
              <Td>{categoryLabel(c.category)}</Td>
              <Td>{formatWinProb(baseline.get(c.category) ?? null)}</Td>
              <Td>{formatWinProb(c.win_prob)}</Td>
              <Td>{formatWinChange(c.delta)}</Td>
            </tr>
          ))}
          <tr className="border-b font-semibold">
            <Td>本週勝率</Td>
            <Td>{formatWinProb(data.baseline.win_prob)}</Td>
            <Td>{formatWinProb(option.win_prob)}</Td>
            <Td>{formatWinChange(option.delta)}</Td>
          </tr>
        </SimpleTable>
      )}
      <p className="text-xs text-muted-foreground">
        變化為跟不換人相比；Streaming 建議的 ΔW 只計簽入球員的貢獻（已扣除只丟人就有的改善），兩者數字可能不同。
      </p>
    </div>
  );
}
