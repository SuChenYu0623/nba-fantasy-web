import type { PlayerRef } from "./queries";

type Select = ((playerId: string) => void) | undefined;

// 沒有 onSelect（詳細面板尚不可用）或 name 為 null（沒有預測）時不可點。
export function PlayerName({ player, onSelect }: { player: PlayerRef; onSelect?: Select }) {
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
    </span>
  );
}

export function PlayerList({ players, onSelect }: { players: PlayerRef[]; onSelect?: Select }) {
  return (
    <span className="flex flex-wrap gap-x-2">
      {players.map((p) => <PlayerName key={p.player_id} player={p} onSelect={onSelect} />)}
    </span>
  );
}
