'use client';

import { useMemo, useState } from "react";
import { BoardDefinition, CharacterDefinition, Difficulty, GameSettings } from "@/types/game";

interface SetupScreenProps {
  boards: BoardDefinition[];
  characters: CharacterDefinition[];
  onStart: (settings: GameSettings) => void;
}

const difficultyOptions: Difficulty[] = ["easy", "medium", "hard"];

export const SetupScreen = ({ boards, characters, onStart }: SetupScreenProps) => {
  const [selectedBoard, setSelectedBoard] = useState<string>(boards[0]?.id ?? "");
  const [aiCount, setAiCount] = useState<number>(2);
  const [difficulties, setDifficulties] = useState<Difficulty[]>(["easy", "medium", "hard"]);
  const [humanCharacter, setHumanCharacter] = useState<string>(characters[0]?.id ?? "");
  const [hoverCharacter, setHoverCharacter] = useState<string | null>(null);

  const availableCharacters = useMemo(
    () => characters.filter((character) => character.id !== humanCharacter),
    [characters, humanCharacter],
  );

  const aiCharacters = useMemo(() => {
    const pool = [...availableCharacters];
    const picks = [];
    for (let index = 0; index < aiCount; index += 1) {
      if (pool[index]) {
        picks.push(pool[index].id);
      } else if (availableCharacters[0]) {
        picks.push(availableCharacters[0].id);
      }
    }
    return picks;
  }, [availableCharacters, aiCount]);

  const startGame = () => {
    const settings: GameSettings = {
      boardId: selectedBoard,
      aiCount,
      aiDifficulties: Array.from({ length: aiCount }, (_, index) => difficulties[index] ?? "easy"),
      humanCharacter: humanCharacter as any,
      aiCharacters: aiCharacters as any,
    };
    onStart(settings);
  };

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-6 py-12 text-white">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.35),_transparent_55%)]" />
      <div className="w-full rounded-[2.5rem] border border-white/10 bg-slate-950/80 p-10 shadow-2xl backdrop-blur">
        <header className="text-center">
          <h1 className="text-4xl font-black uppercase tracking-[0.4em] text-white drop-shadow-lg">
            Metro Monopoly
          </h1>
          <p className="mt-3 text-base text-white/70">
            Choose your board, pick your avatar, invite up to three AIs, and dominate the city.
          </p>
        </header>

        <section className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
            Select a Board
          </h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {boards.map((board) => {
              const isActive = board.id === selectedBoard;
              return (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => setSelectedBoard(board.id)}
                  className={`rounded-3xl border px-6 py-5 text-left shadow-xl transition duration-300 hover:-translate-y-1 hover:shadow-emerald-500/30 focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
                    isActive
                      ? "border-cyan-500 bg-cyan-500/30"
                      : "border-white/10 bg-white/5"
                  }`}
                >
                  <h3 className="text-xl font-semibold text-white">{board.name}</h3>
                  <p className="mt-2 text-sm text-white/70">{board.description}</p>
                  <span className="mt-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-[0.65rem] uppercase tracking-[0.4em] text-white/70">
                    {board.tagline}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
            Choose Your Character
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {characters.map((character) => {
              const isSelected = character.id === humanCharacter;
              return (
                <button
                  key={character.id}
                  type="button"
                  onClick={() => setHumanCharacter(character.id)}
                  onMouseEnter={() => setHoverCharacter(character.id)}
                  onMouseLeave={() => setHoverCharacter(null)}
                  className={`group relative overflow-hidden rounded-3xl border px-5 py-6 text-left shadow-xl transition duration-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-500/30"
                      : "border-white/10 bg-white/5 hover:-translate-y-1"
                  }`}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                  <div
                    className={`mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${character.animationClass}`}
                    style={{ background: `${character.color}33`, color: character.color }}
                  >
                    {character.icon}
                  </div>
                  <h3 className="text-lg font-semibold text-white">{character.name}</h3>
                  <p className="mt-2 text-sm text-white/70">{character.description}</p>
                  <span className="mt-4 inline-block rounded-full bg-white/10 px-3 py-1 text-[0.6rem] uppercase tracking-[0.3em] text-white/50">
                    {isSelected ? "Selected" : hoverCharacter === character.id ? "Hover" : "Available"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
            AI Opposition
          </h2>
          <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <label className="flex w-full flex-col gap-2 text-sm md:w-1/3">
              <span className="uppercase tracking-[0.3em] text-white/60">AI Count</span>
              <input
                type="range"
                min={0}
                max={3}
                value={aiCount}
                onChange={(event) => setAiCount(Number(event.target.value))}
              />
              <div className="rounded-full bg-white/10 px-3 py-1 text-center text-xs uppercase tracking-wide text-white/70">
                {aiCount} {aiCount === 1 ? "Opponent" : "Opponents"}
              </div>
            </label>
            <div className="flex-1 rounded-3xl border border-white/10 bg-white/5 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">
                Difficulty
              </h3>
              {Array.from({ length: aiCount }).map((_, index) => (
                <div key={index} className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">AI #{index + 1}</p>
                    <p className="text-xs text-white/50">
                      Character: {aiCharacters[index] ?? "Assigned"}
                    </p>
                  </div>
                  <select
                    className="rounded-xl bg-slate-900/60 px-3 py-2 text-xs uppercase tracking-wide text-white/80 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    value={difficulties[index] ?? "easy"}
                    onChange={(event) => {
                      const next = [...difficulties];
                      next[index] = event.target.value as Difficulty;
                      setDifficulties(next);
                    }}
                  >
                    {difficultyOptions.map((option) => (
                      <option key={option} value={option}>
                        {option.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              {aiCount === 0 && (
                <p className="mt-4 rounded-2xl bg-black/30 px-3 py-3 text-xs text-white/50">
                  No AI opponents selected. You can add them later from game settings.
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={startGame}
            className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-10 py-3 text-base font-semibold uppercase tracking-[0.3em] text-white shadow-2xl transition hover:shadow-pink-500/40 focus:outline-none focus:ring-4 focus:ring-purple-500/40"
          >
            Start Adventure
          </button>
        </div>
      </div>
    </div>
  );
};
