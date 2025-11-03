'use client';

import { useMemo, useState } from "react";
import { BoardDefinition, Player, TradeOffer } from "@/types/game";
import { getSpaceById } from "@/lib/gameUtils";

interface TradeModalProps {
  isOpen: boolean;
  board: BoardDefinition;
  players: Player[];
  currentPlayer: Player;
  onClose: () => void;
  onSubmit: (offer: TradeOffer) => void;
}

export const TradeModal = ({
  isOpen,
  board,
  players,
  currentPlayer,
  onClose,
  onSubmit,
}: TradeModalProps) => {
  const [targetId, setTargetId] = useState<string>("");
  const [giveProps, setGiveProps] = useState<string[]>([]);
  const [takeProps, setTakeProps] = useState<string[]>([]);
  const [giveCash, setGiveCash] = useState<number>(0);
  const [takeCash, setTakeCash] = useState<number>(0);
  const [message, setMessage] = useState<string>("");

  const targets = useMemo(
    () => players.filter((player) => player.id !== currentPlayer.id && !player.isBankrupt),
    [players, currentPlayer.id],
  );

  const reset = () => {
    setTargetId("");
    setGiveProps([]);
    setTakeProps([]);
    setGiveCash(0);
    setTakeCash(0);
    setMessage("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const toggle = (list: string[], setter: (value: string[]) => void, id: string) => {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  };

  const submit = () => {
    if (!targetId) return;
    const offer: TradeOffer = {
      fromPlayerId: currentPlayer.id,
      toPlayerId: targetId,
      giveCash,
      takeCash,
      giveProperties: giveProps,
      takeProperties: takeProps,
      message,
    };
    onSubmit(offer);
    handleClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4 py-8 backdrop-blur">
      <div className="relative w-full max-w-3xl rounded-3xl border border-white/10 bg-slate-950/95 p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-5 top-5 rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-wide text-white/70 transition hover:bg-white/20"
        >
          Close
        </button>
        <h2 className="text-2xl font-bold">Trade Proposal</h2>
        <p className="mt-1 text-sm text-white/70">
          Propose a deal with another player. Offer properties or cash and request what you want in return.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">
              Choose Player
            </h3>
            <select
              className="mt-2 w-full rounded-xl bg-slate-900/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
            >
              <option value="">Select opponent</option>
              {targets.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} — ${player.cash}
                </option>
              ))}
            </select>

            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase text-white/60">You Offer</h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {currentPlayer.properties.length === 0 && (
                  <p className="text-xs text-white/40">No properties to offer.</p>
                )}
                {currentPlayer.properties.map((id) => {
                  const space = getSpaceById(board, id);
                  if (!space) return null;
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => toggle(giveProps, setGiveProps, id)}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        giveProps.includes(id)
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                          : "border-white/10 bg-white/5 text-white/70 hover:border-white/30"
                      }`}
                    >
                      {space.shortName}
                    </button>
                  );
                })}
              </div>
              <label className="mt-4 block text-xs font-semibold uppercase text-white/60">
                Cash You Offer
                <input
                  type="number"
                  min={0}
                  className="mt-1 w-full rounded-xl bg-slate-900/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  value={giveCash}
                  onChange={(event) => setGiveCash(Number(event.target.value))}
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-white/70">
              You Request
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {targetId
                ? players
                    .find((player) => player.id === targetId)
                    ?.properties.map((id) => {
                      const space = getSpaceById(board, id);
                      if (!space) return null;
                      return (
                        <button
                          type="button"
                          key={id}
                          onClick={() => toggle(takeProps, setTakeProps, id)}
                          className={`rounded-full border px-3 py-1 text-xs transition ${
                            takeProps.includes(id)
                              ? "border-amber-400 bg-amber-500/20 text-amber-200"
                              : "border-white/10 bg-white/5 text-white/70 hover:border-white/30"
                          }`}
                        >
                          {space.shortName}
                        </button>
                      );
                    })
                : (
                  <p className="text-xs text-white/40">
                    Select a player to see their properties.
                  </p>
                )}
            </div>
            <label className="mt-4 block text-xs font-semibold uppercase text-white/60">
              Cash You Request
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-xl bg-slate-900/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                value={takeCash}
                onChange={(event) => setTakeCash(Number(event.target.value))}
              />
            </label>
            <label className="mt-4 block text-xs font-semibold uppercase text-white/60">
              Message
              <textarea
                rows={3}
                className="mt-1 w-full rounded-xl bg-slate-900/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                placeholder="Sweeten the deal with a pitch..."
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold uppercase tracking-wide text-white/70 transition hover:bg-white/10"
            onClick={handleClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 px-5 py-2 text-sm font-semibold uppercase tracking-wide text-white shadow-lg transition hover:shadow-cyan-500/40 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            disabled={!targetId}
            onClick={submit}
          >
            Send Offer
          </button>
        </div>
      </div>
    </div>
  );
};
