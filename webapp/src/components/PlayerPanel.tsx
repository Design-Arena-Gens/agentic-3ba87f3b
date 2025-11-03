import { BoardDefinition, Player } from "@/types/game";
import { getSpaceById } from "@/lib/gameUtils";

interface PlayerPanelProps {
  player: Player;
  board: BoardDefinition;
  isActive: boolean;
}

export const PlayerPanel = ({ player, board, isActive }: PlayerPanelProps) => {
  const properties = player.properties
    .map((id) => getSpaceById(board, id))
    .filter(Boolean);
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg transition-all duration-300 ${
        isActive ? "scale-[1.02] border-white/40 shadow-cyan-500/30" : "border-white/10"
      }`}
      style={{ background: "linear-gradient(145deg, rgba(255,255,255,0.08), rgba(0,0,0,0.25))" }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`character-chip ${player.characterId}`}
            style={{ borderColor: player.color }}
          >
            <span>{player.characterId.slice(0, 2).toUpperCase()}</span>
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">{player.name}</h3>
            <p className="text-xs uppercase tracking-wide text-white/60">
              {player.kind === "human" ? "Human" : `${player.difficulty?.toUpperCase()} AI`}
            </p>
          </div>
        </div>
        <div className="rounded-full bg-black/40 px-3 py-1 text-xs font-semibold text-white/80">
          ${player.cash}
        </div>
      </div>
      {player.jailedTurns > 0 && (
        <div className="rounded-lg bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-200">
          In Jail: {player.jailedTurns} turn(s) remaining
        </div>
      )}
      {player.isBankrupt ? (
        <div className="rounded-lg bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-200">
          Bankrupt — eliminated
        </div>
      ) : properties.length > 0 ? (
        <div className="flex flex-wrap gap-2 text-[0.65rem]">
          {properties.map((space) => (
            <span
              key={space!.id}
              className="rounded-full px-2 py-1 font-semibold text-white/90"
              style={{
                background: `${space!.color ?? "#1f2937"}d9`,
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              {space!.shortName}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-white/40">No properties owned yet.</p>
      )}
    </div>
  );
};
