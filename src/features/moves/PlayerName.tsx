import { injuryLabel } from "./format";
import type { PlayerRef } from "./queries";

type Select = ((playerId: string) => void) | undefined;

// 沒有 onSelect（詳細面板尚不可用）或 name 為 null（沒有預測）時不可點。
// showInjury 只在推薦「收進來」的球員欄位開啟（撿、收到、補入、簽）；要丟出去的人傷況不影響決策。
type PlayerNameProps = { player: PlayerRef; onSelect?: Select; showInjury?: boolean };

export function PlayerName({ player, onSelect, showInjury }: PlayerNameProps) {
  const label = player.name ?? player.player_id;
  return (
    <span className="whitespace-nowrap">
      {onSelect && player.name !== null ? (
        <button type="button" className="hover:underline" onClick={() => onSelect(player.player_id)}>
          {label}
        </button>
      ) : (
        label
      )}
      {player.nba_team && <span className="ml-1 text-xs text-muted-foreground">{player.nba_team}</span>}
      {showInjury && player.injury && (
        <span className={`ml-1 text-xs ${player.injury.status === "GTD" ? "text-muted-foreground" : "text-destructive"}`}>
          {injuryLabel(player.injury)}
        </span>
      )}
    </span>
  );
}

export function PlayerList({ players, onSelect, showInjury }: { players: PlayerRef[]; onSelect?: Select; showInjury?: boolean }) {
  return (
    <span className="flex flex-wrap gap-x-2">
      {players.map((p) => <PlayerName key={p.player_id} player={p} onSelect={onSelect} showInjury={showInjury} />)}
    </span>
  );
}
