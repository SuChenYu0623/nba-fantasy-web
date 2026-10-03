import { categoryLabel } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatDollars, formatStat } from "@/features/valuation/format";
import { cn } from "@/lib/utils";
import { formatField, STAT_FIELDS } from "./format";
import type { Mode } from "./ModeToggle";
import type { PerGame, TeamPlayer } from "./queries";

const STAT_HEADERS = STAT_FIELDS.map(([field, key]) => (field === "dd_rate" ? "DD機率" : categoryLabel(key)));
const LEADING = ["位置", "球員", "NBA 隊", "Yahoo 位置"];
const HEADERS: Record<Mode, string[]> = {
  projection: [...LEADING, ...STAT_HEADERS, "每週場數", "整季排名", "每場排名", "金額"],
  actual: [...LEADING, ...STAT_HEADERS, "已出賽"],
};
// 數據欄之後的欄數；加總列在這些欄留白。
const TRAILING: Record<Mode, number> = { projection: 4, actual: 1 };

function StatCells({ line, sum = false }: { line: PerGame | null; sum?: boolean }) {
  return STAT_FIELDS.map(([field]) => <Td key={field}>{line ? formatField(line, field, sum) : "—"}</Td>);
}

// 沒有預測（不在估值中）或詳細面板尚不可用（onSelect 未給）時，名字不可點。
function PlayerRow({ p, mode, onSelect }: { p: TeamPlayer; mode: Mode; onSelect?: (playerId: string) => void }) {
  const label = p.player.name ?? p.player.player_id;
  const proj = p.projection;
  return (
    <tr className={cn("border-b", p.slot === "IL" && "opacity-50")}>
      <Td>{p.slot}</Td>
      <Td>
        {onSelect && proj ? (
          <button type="button" className="whitespace-nowrap hover:underline" onClick={() => onSelect(p.player.player_id)}>
            {label}
          </button>
        ) : (
          <span className="whitespace-nowrap">{label}</span>
        )}
      </Td>
      <Td>{p.player.nba_team ?? "—"}</Td>
      <Td>{p.yahoo_positions}</Td>
      {mode === "projection" ? (
        <>
          <StatCells line={proj?.per_game ?? null} />
          <Td>{proj ? formatStat(proj.weekly_games) : "—"}</Td>
          <Td>{proj?.rank ?? "—"}</Td>
          <Td>{proj?.per_game_rank ?? "—"}</Td>
          <Td>{proj ? formatDollars(proj.dollars) : "—"}</Td>
        </>
      ) : (
        <>
          <StatCells line={p.actual.per_game} />
          <Td>{p.actual.games}</Td>
        </>
      )}
    </tr>
  );
}

function SumRow({ label, line, trailing }: { label: string; line: PerGame; trailing: number }) {
  return (
    <tr className="border-b font-medium">
      <td colSpan={LEADING.length} className="px-2 py-1">{label}</td>
      <StatCells line={line} sum />
      {Array.from({ length: trailing }, (_, i) => <td key={i} />)}
    </tr>
  );
}

export function TeamPlayersTable({ players, lines, mode, onSelect }: {
  players: TeamPlayer[];
  lines: { per_game: PerGame; weekly: PerGame };
  mode: Mode;
  onSelect?: (playerId: string) => void;
}) {
  return (
    <SimpleTable label="球員" headers={HEADERS[mode]}>
      {players.map((p) => <PlayerRow key={p.player.player_id} p={p} mode={mode} onSelect={onSelect} />)}
      <SumRow label="場均加總" line={lines.per_game} trailing={TRAILING[mode]} />
      <SumRow label="每週總量" line={lines.weekly} trailing={TRAILING[mode]} />
    </SimpleTable>
  );
}
