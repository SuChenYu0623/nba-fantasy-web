import { PlayerName } from "@/features/moves/PlayerName";
import { cn } from "@/lib/utils";
import { dayLabel, formatWinChange, slotLabel } from "./format";
import type { Matchup } from "./queries";

const TH = "whitespace-nowrap border-b px-2 py-2 text-left font-medium";

// recommended_from 之前的日子（已發生與當天鎖定，陣容為推算）淡化；recommended_from 為 null 時不淡化。
// 建議坐板凳的格子在位置下方加一行本週勝率增量（格式同 Streaming 的 ΔW）。
// ISO 日期字串可直接比較大小。SimpleTable 只收字串表頭，無法逐欄加 class，所以這裡自己寫 table。
export function LineupTable({ lineup, onSelect }: {
  lineup: Matchup["lineup"];
  onSelect?: (playerId: string) => void;
}) {
  const from = lineup.recommended_from;
  const dim = (day: string) => from !== null && day < from;
  return (
    <table aria-label="每日先發" className="w-full border-collapse text-sm">
      <thead>
        <tr>
          <th scope="col" className={TH}>球員</th>
          <th scope="col" className={TH}>Yahoo 位置</th>
          {lineup.days.map((day) => (
            <th key={day} scope="col" className={cn(TH, dim(day) && "opacity-50")}>{dayLabel(day)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lineup.players.map((p) => (
          <tr key={p.player.player_id} className="border-b">
            <td className="px-2 py-1"><PlayerName player={p.player} onSelect={onSelect} /></td>
            <td className="px-2 py-1">{p.yahoo_positions}</td>
            {lineup.days.map((day) => {
              const gain = p.bench_gain[day];
              return (
                <td key={day} className={cn("px-2 py-1", dim(day) && "opacity-50")}>
                  {slotLabel(p.slots[day])}
                  {gain !== undefined && (
                    <span className="block text-xs text-green-600">{`建議坐板凳 ${formatWinChange(gain)}`}</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
