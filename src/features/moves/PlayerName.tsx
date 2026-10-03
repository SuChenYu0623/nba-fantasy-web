import type { PlayerRef } from "./queries";

export function PlayerName({ player, onSelect }: { player: PlayerRef; onSelect: (playerId: string) => void }) {
  return (
    <span className="whitespace-nowrap">
      <button type="button" className="hover:underline" onClick={() => onSelect(player.player_id)}>
        {player.name ?? player.player_id}
      </button>
      {player.nba_team && <span className="ml-1 text-xs text-muted-foreground">{player.nba_team}</span>}
    </span>
  );
}

export function PlayerList({ players, onSelect }: { players: PlayerRef[]; onSelect: (playerId: string) => void }) {
  return (
    <span className="flex flex-wrap gap-x-2">
      {players.map((p) => <PlayerName key={p.player_id} player={p} onSelect={onSelect} />)}
    </span>
  );
}
