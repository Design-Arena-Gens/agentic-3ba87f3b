interface ControlPanelProps {
  canRoll: boolean;
  canEnd: boolean;
  canBuy: boolean;
  canSell: boolean;
  canTrade: boolean;
  onRoll: () => void;
  onEnd: () => void;
  onBuy: () => void;
  onSell: () => void;
  onTrade: () => void;
  dice?: [number, number];
  message?: string;
}

const buttonBase =
  "flex-1 rounded-xl px-4 py-3 text-sm font-semibold uppercase tracking-wide transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2";

export const ControlPanel = ({
  canRoll,
  canEnd,
  canBuy,
  canSell,
  canTrade,
  onRoll,
  onEnd,
  onBuy,
  onSell,
  onTrade,
  dice,
  message,
}: ControlPanelProps) => (
  <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-black/50 p-5 text-white shadow-2xl backdrop-blur">
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        className={`${buttonBase} ${
          canRoll
            ? "bg-gradient-to-br from-purple-500 via-indigo-500 to-cyan-400 text-white shadow-lg hover:shadow-purple-500/50 focus:ring-purple-500"
            : "cursor-not-allowed bg-white/10 text-white/40"
        }`}
        onClick={onRoll}
        disabled={!canRoll}
      >
        Roll Dice
      </button>
      <button
        type="button"
        className={`${buttonBase} ${
          canEnd
            ? "bg-gradient-to-br from-teal-500 via-emerald-500 to-lime-400 text-slate-900 shadow-lg hover:shadow-emerald-500/40 focus:ring-emerald-400"
            : "cursor-not-allowed bg-white/10 text-white/40"
        }`}
        onClick={onEnd}
        disabled={!canEnd}
      >
        End Turn
      </button>
    </div>
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        className={`${buttonBase} ${
          canBuy
            ? "bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-slate-900 shadow-lg hover:shadow-orange-500/40 focus:ring-orange-400"
            : "cursor-not-allowed bg-white/10 text-white/40"
        }`}
        onClick={onBuy}
        disabled={!canBuy}
      >
        Buy Property
      </button>
      <button
        type="button"
        className={`${buttonBase} ${
          canSell
            ? "bg-gradient-to-br from-slate-500 via-slate-600 to-slate-700 text-white shadow-lg hover:shadow-slate-700/40 focus:ring-slate-500"
            : "cursor-not-allowed bg-white/10 text-white/40"
        }`}
        onClick={onSell}
        disabled={!canSell}
      >
        Sell Property
      </button>
      <button
        type="button"
        className={`${buttonBase} ${
          canTrade
            ? "bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-500 text-white shadow-lg hover:shadow-sky-500/40 focus:ring-sky-400"
            : "cursor-not-allowed bg-white/10 text-white/40"
        }`}
        onClick={onTrade}
        disabled={!canTrade}
      >
        Trade
      </button>
    </div>
    <div className="rounded-2xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white/80 shadow-inner">
      <p className="font-semibold uppercase tracking-wide text-white/60">
        Dice
      </p>
      {dice ? (
        <div className="mt-2 flex items-center gap-3 text-2xl font-bold text-white">
          <span className="die">{dice[0]}</span>
          <span className="die">{dice[1]}</span>
          <span className="text-xl text-white/60">= {dice[0] + dice[1]}</span>
        </div>
      ) : (
        <p className="mt-2 text-xs text-white/50">Roll to see your fate.</p>
      )}
    </div>
    {message && (
      <div className="rounded-2xl border border-white/5 bg-white/10 px-4 py-3 text-sm text-rose-100 shadow-lg">
        {message}
      </div>
    )}
  </div>
);
