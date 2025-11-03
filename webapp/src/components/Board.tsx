import { BoardDefinition, Player } from "@/types/game";
import { boardPositions } from "@/lib/boardLayout";

interface BoardProps {
  board: BoardDefinition;
  players: Player[];
  activePlayerId: string;
}

const typeLabel = (type: string) => {
  switch (type) {
    case "property":
      return "Property";
    case "railroad":
      return "Line";
    case "utility":
      return "Utility";
    case "tax":
      return "Tax";
    case "chance":
      return "Chance";
    case "community":
      return "Community";
    case "goToJail":
      return "Go To Jail";
    default:
      return "";
  }
};

export const Board = ({ board, players, activePlayerId }: BoardProps) => (
  <div
    className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border-4 shadow-2xl transition-all duration-500"
    style={{
      borderColor: board.theme.border,
      background: board.theme.background,
    }}
  >
    <div className="grid grid-cols-11 grid-rows-11 gap-1 p-2 lg:gap-2">
      {board.spaces.map((space) => {
        const position = boardPositions[space.index];
        const occupyingPlayers = players.filter(
          (player) => !player.isBankrupt && player.position === space.index,
        );
        return (
          <div
            key={space.id}
            className="relative flex flex-col items-center justify-end rounded-md border bg-white/80 px-1 py-1 text-center text-[0.55rem] uppercase tracking-tight shadow-sm transition-transform duration-300 hover:scale-[1.03] sm:text-[0.65rem]"
            style={{
              gridColumn: position.col,
              gridRow: position.row,
              borderColor: `${board.theme.border}15`,
            }}
          >
            {space.color && (
              <div
                className="mb-1 h-1.5 w-full rounded-full"
                style={{ backgroundColor: space.color }}
              />
            )}
            <span className="font-semibold text-slate-800">{space.shortName}</span>
            <span className="text-[0.5rem] text-slate-500">
              {typeLabel(space.type)}
            </span>
            {space.cost && (
              <span className="mt-1 rounded-full bg-slate-800/10 px-2 py-[2px] text-[0.45rem] font-semibold text-slate-700">
                ${space.cost}
              </span>
            )}
            <div className="absolute inset-x-0 bottom-1 flex flex-wrap items-center justify-center gap-1">
              {occupyingPlayers.map((player) => (
                <div
                  key={player.id}
                  className={`token ${player.id === activePlayerId ? "token-active" : ""} ${
                    player.isMoving ? "token-moving" : ""
                  }`}
                  style={{
                    background: player.color,
                  }}
                  title={player.name}
                >
                  <span className="token-icon">{player.characterId.slice(0, 2).toUpperCase()}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      <div
        className="col-span-9 col-start-2 row-span-9 row-start-2 flex flex-col items-center justify-center rounded-[2rem] px-6 text-center text-white shadow-inner backdrop-blur"
        style={{
          background: `${board.theme.primary}e6`,
        }}
      >
        <h2 className="text-3xl font-bold tracking-wide drop-shadow-lg md:text-4xl">
          {board.name}
        </h2>
        <p className="mt-3 max-w-sm text-sm text-white/80">{board.tagline}</p>
        <span className="mt-6 inline-flex rounded-full bg-white/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-white/70">
          {board.description}
        </span>
      </div>
    </div>
  </div>
);
