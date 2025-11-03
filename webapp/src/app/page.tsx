/* eslint-disable react/no-array-index-key */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Board } from "@/components/Board";
import { ControlPanel } from "@/components/ControlPanel";
import { PlayerPanel } from "@/components/PlayerPanel";
import { TradeModal } from "@/components/TradeModal";
import { SetupScreen } from "@/components/SetupScreen";
import { boardDefinitions } from "@/lib/boardConfigs";
import { characters, characterById } from "@/lib/characters";
import { chanceCards, communityChestCards, drawRandomCard } from "@/lib/cards";
import { shouldBuyProperty, chooseToSell, pickPropertyToSell, evaluateTrade } from "@/lib/ai";
import {
  activePlayers,
  calculateNetWorth,
  calculateRent,
  findOwner,
  getSpaceById,
  getSpaceByIndex,
  nextActivePlayerId,
  rollDice,
  wrapPosition,
} from "@/lib/gameUtils";
import type {
  BoardDefinition,
  BoardSpace,
  Card,
  GameSettings,
  GameState,
  Player,
  TradeOffer,
} from "@/types/game";

const INITIAL_CASH = 1500;
const GO_BONUS = 200;
const JAIL_INDEX = 10;

const makeId = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto && crypto.randomUUID()) ||
  Math.random().toString(36).slice(2);

const mapLog = (state: GameState, message: string) => ({
  id: makeId(),
  message,
  turn: state.turn,
  timestamp: Date.now(),
});

const withLog = (state: GameState, message: string) => {
  const logEntry = mapLog(state, message);
  return [logEntry, ...state.log].slice(0, 120);
};

const checkVictory = (state: GameState): GameState => {
  const alive = activePlayers(state.players);
  if (alive.length <= 1) {
    return {
      ...state,
      phase: "gameOver",
      winnerId: alive[0]?.id,
      log: withLog(state, `${alive[0]?.name ?? "Nobody"} controls the board!`),
    };
  }
  return state;
};

const applyBankruptcy = (state: GameState, playerId: string, cause: string) => {
  const players = state.players.map((player) =>
    player.id === playerId
      ? {
          ...player,
          cash: 0,
          properties: [],
          isBankrupt: true,
        }
      : player,
  );
  const nextState = {
    ...state,
    players,
    log: withLog(state, `${players.find((p) => p.id === playerId)?.name ?? "Player"} is bankrupt (${cause}).`),
  };
  return checkVictory(nextState);
};

const payPlayer = (
  state: GameState,
  payerId: string,
  receiverId: string,
  amount: number,
  reason: string,
) => {
  const payer = state.players.find((player) => player.id === payerId);
  if (!payer) return state;
  if (payer.cash < amount) {
    return applyBankruptcy(state, payerId, reason);
  }
  const players = state.players.map((player) => {
    if (player.id === payerId) {
      return { ...player, cash: player.cash - amount };
    }
    if (player.id === receiverId) {
      return { ...player, cash: player.cash + amount };
    }
    return player;
  });
  return {
    ...state,
    players,
    log: withLog(state, `${payer.name} paid $${amount} to ${players.find((p) => p.id === receiverId)?.name} for ${reason}.`),
  };
};

const adjustCash = (state: GameState, playerId: string, delta: number, reason: string) => {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) return state;
  const cashAfter = player.cash + delta;
  if (cashAfter < 0) {
    return applyBankruptcy(state, playerId, reason);
  }
  const players = state.players.map((entry) =>
    entry.id === playerId ? { ...entry, cash: cashAfter } : entry,
  );
  const action = delta >= 0 ? "received" : "paid";
  return {
    ...state,
    players,
    log: withLog(
      state,
      `${player.name} ${action} $${Math.abs(delta)} ${delta >= 0 ? "from the bank" : "to the bank"} (${reason}).`,
    ),
  };
};

const releaseFromJail = (player: Player) => ({
  ...player,
  jailedTurns: 0,
});

const moveDirectly = (
  state: GameState,
  playerId: string,
  index: number,
  collectGo: boolean,
  reason: string,
) => {
  const players = state.players.map((player) => {
    if (player.id !== playerId) return player;
    const wrappedIndex = wrapPosition(index);
    const passedGo = collectGo && wrappedIndex < player.position;
    return {
      ...player,
      position: wrappedIndex,
      cash: passedGo ? player.cash + GO_BONUS : player.cash,
    };
  });
  let newState: GameState = {
    ...state,
    players,
    log: withLog(state, `${players.find((p) => p.id === playerId)?.name ?? "Player"} moved to ${getSpaceByIndex(state.board, index)?.name} (${reason}).`),
  };
  return newState;
};

const applyCardEffect = (
  state: GameState,
  playerId: string,
  card: Card,
  type: "chance" | "community",
): { state: GameState; message: string } => {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) return { state, message: "" };
  let nextState: GameState = {
    ...state,
    upcomingCard: { card, type },
    log: withLog(state, `${player.name} drew ${card.title}. ${card.description}`),
  };
  switch (card.effect.type) {
    case "advanceToGo":
      nextState = moveDirectly(nextState, playerId, 0, true, card.title);
      break;
    case "cash":
      nextState = adjustCash(nextState, playerId, card.effect.amount, card.title);
      break;
    case "move":
      nextState = moveDirectly(nextState, playerId, card.effect.index, true, card.title);
      break;
    case "jail":
      nextState = {
        ...nextState,
        players: nextState.players.map((entry) =>
          entry.id === playerId
            ? { ...entry, position: JAIL_INDEX, jailedTurns: 3 }
            : entry,
        ),
        log: withLog(nextState, `${player.name} heads straight to jail!`),
      };
      break;
    case "jailFree":
      nextState = {
        ...nextState,
        players: nextState.players.map((entry) =>
          entry.id === playerId ? { ...entry, jailFreeCards: entry.jailFreeCards + 1 } : entry,
        ),
        log: withLog(nextState, `${player.name} pockets a jail free card.`),
      };
      break;
    case "collectFromPlayers": {
      let interim = nextState;
      const { amount } = card.effect;
      nextState.players
        .filter((opponent) => opponent.id !== playerId && !opponent.isBankrupt)
        .forEach((opponent) => {
          interim = payPlayer(interim, opponent.id, playerId, amount, card.title);
        });
      nextState = interim;
      break;
    }
    case "payPlayers": {
      let interim = nextState;
      const { amount } = card.effect;
      nextState.players
        .filter((opponent) => opponent.id !== playerId && !opponent.isBankrupt)
        .forEach((opponent) => {
          interim = payPlayer(interim, playerId, opponent.id, amount, card.title);
        });
      nextState = interim;
      break;
    }
    case "repairs": {
      const owned = player.properties.length;
      const total = owned * card.effect.houseCost;
      nextState = adjustCash(nextState, playerId, -total, `${card.title} repairs`);
      break;
    }
    case "slide":
      nextState = adjustCash(nextState, playerId, card.effect.amount, "Market slide");
      break;
    case "moveNearest": {
      const { spaceTypes, rentMultiplier } = card.effect;
      const currentIndex = player.position;
      let distance = 1;
      while (distance < 40) {
        const candidate = getSpaceByIndex(nextState.board, currentIndex + distance);
        if (candidate && spaceTypes.includes(candidate.type)) {
          nextState = moveDirectly(nextState, playerId, candidate.index, true, card.title);
          const owner = findOwner(nextState.board, candidate.id, nextState.players);
          if (owner && owner.id !== playerId) {
            let rent = calculateRent(owner, candidate, nextState.board);
            if (rentMultiplier) rent *= rentMultiplier;
            nextState = payPlayer(nextState, playerId, owner.id, rent, candidate.name);
          }
          break;
        }
        distance += 1;
      }
      break;
    }
    default:
      break;
  }
  return { state: nextState, message: `${card.title}: ${card.description}` };
};

const sellPropertyToBank = (
  state: GameState,
  playerId: string,
  propertyId: string,
) => {
  const space = getSpaceById(state.board, propertyId);
  if (!space?.cost) return state;
  const players = state.players.map((player) => {
    if (player.id !== playerId) return player;
    return {
      ...player,
      properties: player.properties.filter((id) => id !== propertyId),
      cash: player.cash + Math.floor((space.cost ?? 0) / 2),
    };
  });
  return {
    ...state,
    players,
    log: withLog(state, `${players.find((p) => p.id === playerId)?.name ?? "Player"} sold ${space.name} to the bank for $${Math.floor(space.cost / 2)}.`),
  };
};

const grantPropertyToPlayer = (
  state: GameState,
  playerId: string,
  propertyId: string,
) => {
  const players = state.players.map((player) => {
    if (player.id === playerId) {
      return {
        ...player,
        properties: [...player.properties, propertyId],
      };
    }
    return player;
  });
  return { ...state, players };
};

export default function Home() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [showSetup, setShowSetup] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string>();
  const [tradeOpen, setTradeOpen] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);

  const activePlayer = useMemo(
    () => gameState?.players.find((player) => player.id === gameState.activePlayerId),
    [gameState],
  );

  const currentBoard = gameState?.board;

  const startGame = useCallback(
    (settings: GameSettings) => {
      const board = boardDefinitions.find((entry) => entry.id === settings.boardId) ?? boardDefinitions[0];
      const humanCharacterDef = characterById(settings.humanCharacter);
      const playerList: Player[] = [
        {
          id: "player-1",
          name: "You",
          kind: "human",
          difficulty: undefined,
          position: 0,
          cash: INITIAL_CASH,
          properties: [],
          jailedTurns: 0,
          jailFreeCards: 0,
          isBankrupt: false,
          characterId: humanCharacterDef.id,
          color: humanCharacterDef.color,
        },
      ];

      const aiNames = ["Nova", "Echo", "Vertex"];

      Array.from({ length: settings.aiCount }).forEach((_, index) => {
        const charDef = characterById(
          settings.aiCharacters[index] ?? characters[(index + 1) % characters.length].id,
        );
        playerList.push({
          id: `ai-${index + 1}`,
          name: `${aiNames[index] ?? `AI-${index + 1}`}`,
          kind: "ai",
          difficulty: settings.aiDifficulties[index] ?? "easy",
          position: 0,
          cash: INITIAL_CASH,
          properties: [],
          jailedTurns: 0,
          jailFreeCards: 0,
          isBankrupt: false,
          characterId: charDef.id,
          color: charDef.color,
        });
      });

      const initialState: GameState = {
        board,
        players: playerList,
        phase: "awaitingRoll",
        activePlayerId: playerList[0].id,
        dice: undefined,
        turn: 1,
        log: [],
        trade: undefined,
        prompt: undefined,
        winnerId: undefined,
        upcomingCard: undefined,
        lastAction: undefined,
        doubleRolls: 0,
      };

      initialState.log = withLog(initialState, `${playerList[0].name} will start on ${board.name}.`);

      setGameState(initialState);
      setShowSetup(false);
      setStatusMessage("Roll the dice to begin your conquest.");
    },
    [],
  );

  const animateMovement = useCallback(
    (playerId: string, steps: number, onComplete: () => void) => {
      let traversed = 0;
      const step = () => {
        setGameState((previous) => {
          if (!previous) return previous;
          let log = previous.log;
          const players = previous.players.map((player) => {
            if (player.id !== playerId) return player;
            const nextIndex = wrapPosition(player.position + 1);
            const passedGo = nextIndex < player.position;
            if (passedGo) {
              const entry = mapLog(previous, `${player.name} collected $${GO_BONUS} for passing GO.`);
              log = [entry, ...log].slice(0, 120);
            }
            return {
              ...player,
              position: nextIndex,
              cash: passedGo ? player.cash + GO_BONUS : player.cash,
            };
          });
          return { ...previous, players, log };
        });

        traversed += 1;
        if (traversed < steps) {
          setTimeout(step, 420);
        } else {
          setTimeout(() => {
            setGameState((previous) => {
              if (!previous) return previous;
              const players = previous.players.map((player) =>
                player.id === playerId ? { ...player, isMoving: false } : player,
              );
              return { ...previous, players };
            });
            onComplete();
          }, 360);
        }
      };
      setTimeout(step, 300);
    },
    [],
  );

  const resolveLanding = useCallback(
    (playerId: string, dicePair: [number, number], wasDouble: boolean) => {
      let message: string | undefined;
      setGameState((previous) => {
        if (!previous) return previous;
        const board = previous.board;
        const player = previous.players.find((entry) => entry.id === playerId);
        if (!player) return previous;
        let nextState: GameState = { ...previous, phase: "resolvingSpace", prompt: undefined };
        const space = getSpaceByIndex(board, player.position);
        if (!space) return previous;

        const nextActivePhase = () => {
          if (player.kind === "human" && wasDouble) {
            return "awaitingRoll";
          }
          if (player.kind === "ai" && wasDouble) {
            return "awaitingRoll";
          }
          return "awaitingEnd";
        };

        const finishAndCheck = (state: GameState) => checkVictory(state);

        switch (space.type) {
          case "property":
          case "railroad":
          case "utility": {
            const owner = findOwner(board, space.id, nextState.players);
            if (!owner) {
              if (player.kind === "human") {
                message = `Buy ${space.name} for $${space.cost}?`;
                return {
                  ...nextState,
                  phase: "awaitingDecision",
                  prompt: { type: "purchase", payload: { spaceId: space.id } },
                  log: withLog(nextState, `${player.name} can purchase ${space.name} for $${space.cost}.`),
                };
              }
              if (player.kind === "ai" && player.difficulty) {
                const want = shouldBuyProperty(player, space, player.difficulty);
                if (want && (space.cost ?? 0) <= player.cash) {
                  const players = nextState.players.map((entry) =>
                    entry.id === player.id
                      ? {
                          ...entry,
                          cash: entry.cash - (space.cost ?? 0),
                          properties: [...entry.properties, space.id],
                        }
                      : entry,
                  );
                  message = `${player.name} purchased ${space.shortName}.`;
                  return finishAndCheck({
                    ...nextState,
                    players,
                    phase: nextActivePhase(),
                    log: withLog(
                      nextState,
                      `${player.name} bought ${space.name} for $${space.cost}.`,
                    ),
                  });
                }
                message = `${player.name} passed on ${space.shortName}.`;
                return finishAndCheck({
                  ...nextState,
                  phase: nextActivePhase(),
                  log: withLog(nextState, `${player.name} declined to purchase ${space.name}.`),
                });
              }
            } else if (owner.id !== player.id) {
              const rent = calculateRent(owner, space, board);
              message = `${player.name} owes $${rent} to ${owner.name}.`;
              const updated = payPlayer(nextState, player.id, owner.id, rent, space.name);
              return finishAndCheck({
                ...updated,
                phase: nextActivePhase(),
              });
            } else {
              message = `${player.name} landed on their property ${space.shortName}.`;
              return finishAndCheck({
                ...nextState,
                phase: nextActivePhase(),
                log: withLog(nextState, `${player.name} rested on ${space.name}.`),
              });
            }
            break;
          }
          case "tax": {
            const taxAmount = space.taxAmount ?? 100;
            message = `${player.name} paid $${taxAmount} in taxes.`;
            const updated = adjustCash(nextState, player.id, -taxAmount, `${space.name} tax`);
            return finishAndCheck({
              ...updated,
              phase: nextActivePhase(),
            });
          }
          case "chance":
          case "community": {
            const card =
              space.type === "chance"
                ? drawRandomCard(chanceCards)
                : drawRandomCard(communityChestCards);
            const result = applyCardEffect(nextState, player.id, card, space.type);
            message = result.message;
            return finishAndCheck({
              ...result.state,
              phase: nextActivePhase(),
            });
          }
          case "goToJail": {
            message = `${player.name} sent to jail!`;
            const players = nextState.players.map((entry) =>
              entry.id === player.id
                ? { ...entry, position: JAIL_INDEX, jailedTurns: 3 }
                : entry,
            );
            return finishAndCheck({
              ...nextState,
              players,
              phase: "awaitingEnd",
              log: withLog(nextState, `${player.name} is escorted to jail.`),
            });
          }
          case "jail": {
            message = `${player.name} is just visiting jail.`;
            return finishAndCheck({
              ...nextState,
              phase: nextActivePhase(),
              log: withLog(nextState, `${player.name} is just visiting.`),
            });
          }
          case "freeParking": {
            message = `${player.name} enjoys Free Parking.`;
            return finishAndCheck({
              ...nextState,
              phase: nextActivePhase(),
              log: withLog(nextState, `${player.name} relaxed at Free Parking.`),
            });
          }
          case "go": {
            message = `${player.name} collected $${GO_BONUS} at GO!`;
            return finishAndCheck({
              ...adjustCash(nextState, player.id, GO_BONUS, "Landing on GO"),
              phase: nextActivePhase(),
            });
          }
          default:
            break;
        }

        return finishAndCheck(nextState);
      });
      if (message) {
        setStatusMessage(message);
      }
    },
    [],
  );

  const nextTurn = useCallback(() => {
    setGameState((previous) => {
      if (!previous) return previous;
      const nextId = nextActivePlayerId(previous.activePlayerId, previous.players);
      const nextTurnCount =
        nextId === previous.players[0].id ? previous.turn + 1 : previous.turn;
      return {
        ...previous,
        activePlayerId: nextId,
        phase: "awaitingRoll",
        dice: undefined,
        turn: nextTurnCount,
        doubleRolls: 0,
      };
    });
    setStatusMessage(undefined);
  }, []);

  const handleRoll = useCallback(() => {
    if (!gameState || !activePlayer || gameState.phase !== "awaitingRoll") return;
    if (activePlayer.isBankrupt) {
      nextTurn();
      return;
    }

    const dice = rollDice();
    const newDoubleCount = dice.isDouble ? gameState.doubleRolls + 1 : 0;

    if (activePlayer.jailedTurns > 0) {
      if (dice.isDouble) {
        setStatusMessage(`${activePlayer.name} rolled doubles and escapes jail!`);
        setGameState((previous) => {
          if (!previous) return previous;
          const players = previous.players.map((player) =>
            player.id === activePlayer.id ? releaseFromJail(player) : player,
          );
          const updated: GameState = {
            ...previous,
            players,
            dice: dice.pair,
            phase: "moving",
            doubleRolls: 0,
            log: withLog(previous, `${activePlayer.name} rolled doubles and left jail.`),
          };
          return updated;
        });
        animateMovement(activePlayer.id, dice.value, () =>
          resolveLanding(activePlayer.id, dice.pair, dice.isDouble),
        );
        return;
      }

      setStatusMessage(`${activePlayer.name} remains in jail (${activePlayer.jailedTurns - 1} turns left).`);
      setGameState((previous) => {
        if (!previous) return previous;
        const players = previous.players.map((player) => {
          if (player.id !== activePlayer.id) return player;
          const turnsLeft = player.jailedTurns - 1;
          if (turnsLeft <= 0 && player.cash >= 50) {
            return { ...player, jailedTurns: 0, cash: player.cash - 50 };
          }
          return { ...player, jailedTurns: Math.max(0, turnsLeft) };
        });
        return {
          ...previous,
          players,
          dice: dice.pair,
          phase: "awaitingEnd",
          doubleRolls: 0,
          log: withLog(previous, `${activePlayer.name} failed to escape jail this turn.`),
        };
      });
      return;
    }

    if (dice.isDouble && newDoubleCount >= 3) {
      setStatusMessage(`${activePlayer.name} rolled three doubles in a row! Straight to jail.`);
      setGameState((previous) => {
        if (!previous) return previous;
        const players = previous.players.map((player) =>
          player.id === activePlayer.id
            ? { ...player, position: JAIL_INDEX, jailedTurns: 3 }
            : player,
        );
        return {
          ...previous,
          players,
          dice: dice.pair,
          phase: "awaitingEnd",
          doubleRolls: 0,
          log: withLog(previous, `${activePlayer.name} went to jail for triple doubles.`),
        };
      });
      return;
    }

    setGameState((previous) => {
      if (!previous) return previous;
      const players = previous.players.map((player) =>
        player.id === activePlayer.id ? { ...player, isMoving: true } : player,
      );
      return {
        ...previous,
        dice: dice.pair,
        phase: "moving",
        doubleRolls: newDoubleCount,
        players,
        log: withLog(
          previous,
          `${activePlayer.name} rolled ${dice.pair[0]} + ${dice.pair[1]} = ${dice.value}.`,
        ),
      };
    });

    animateMovement(activePlayer.id, dice.value, () =>
      resolveLanding(activePlayer.id, dice.pair, dice.isDouble),
    );
  }, [gameState, activePlayer, animateMovement, resolveLanding, nextTurn]);

  const handleBuy = useCallback(() => {
    if (!gameState || !activePlayer || gameState.phase !== "awaitingDecision") return;
    const prompt = gameState.prompt;
    if (!prompt || prompt.type !== "purchase") return;
    const space = getSpaceById(gameState.board, prompt.payload.spaceId);
    if (!space || !space.cost) return;
    if (activePlayer.cash < space.cost) {
      setStatusMessage("Not enough cash for this purchase.");
      setGameState((previous) => previous && { ...previous, phase: "awaitingEnd", prompt: undefined });
      return;
    }
    setStatusMessage(`You bought ${space.name}!`);
    setGameState((previous) => {
      if (!previous) return previous;
      const players = previous.players.map((player) =>
        player.id === activePlayer.id
          ? {
              ...player,
              cash: player.cash - space.cost!,
              properties: [...player.properties, space.id],
            }
          : player,
      );
      return {
        ...previous,
        players,
        phase: previous.doubleRolls > 0 ? "awaitingRoll" : "awaitingEnd",
        prompt: undefined,
        log: withLog(previous, `${activePlayer.name} bought ${space.name} for $${space.cost}.`),
      };
    });
  }, [gameState, activePlayer]);

  const handleDeclinePurchase = useCallback(() => {
    if (!gameState || !activePlayer) return;
    const propertyName =
      getSpaceById(gameState.board, gameState.prompt?.payload?.spaceId ?? "")?.name ?? "this property";
    setStatusMessage(`Declined to buy ${propertyName}.`);
    setGameState((previous) => {
      if (!previous) return previous;
      return {
        ...previous,
        phase: previous.doubleRolls > 0 ? "awaitingRoll" : "awaitingEnd",
        prompt: undefined,
        log: withLog(previous, `${activePlayer.name} declined the purchase.`),
      };
    });
  }, [gameState, activePlayer]);

  const handleSell = useCallback(
    (propertyId: string) => {
      if (!gameState || !activePlayer) return;
      setGameState((previous) => {
        if (!previous) return previous;
        const updated = sellPropertyToBank(previous, activePlayer.id, propertyId);
        return { ...updated };
      });
      setStatusMessage(`Sold property back to the bank.`);
    },
    [gameState, activePlayer],
  );

  const handleTradeSubmit = useCallback(
    (offer: TradeOffer) => {
      setGameState((previous) => {
        if (!previous) return previous;
        const recipient = previous.players.find((player) => player.id === offer.toPlayerId);
        if (!recipient) return previous;
        const proposer = previous.players.find((player) => player.id === offer.fromPlayerId);

        if (recipient.kind === "ai" && recipient.difficulty) {
          const accept = evaluateTrade(recipient, offer, previous.board, recipient.difficulty);
          if (!accept) {
            setStatusMessage(`${recipient.name} rejected the trade.`);
            return {
              ...previous,
              log: withLog(previous, `${recipient.name} declined the trade offer.`),
            };
          }
        }

        if (offer.giveCash > 0 && offer.giveCash > (previous.players.find((p) => p.id === offer.fromPlayerId)?.cash ?? 0)) {
          setStatusMessage("Not enough cash to offer.");
          return previous;
        }

        let stateAfter = previous;

        if (offer.giveCash > 0) {
          stateAfter = adjustCash(stateAfter, offer.fromPlayerId, -offer.giveCash, "Trade cash");
          stateAfter = adjustCash(stateAfter, offer.toPlayerId, offer.giveCash, "Trade cash");
        }
        if (offer.takeCash > 0) {
          stateAfter = adjustCash(stateAfter, offer.toPlayerId, -offer.takeCash, "Trade cash");
          stateAfter = adjustCash(stateAfter, offer.fromPlayerId, offer.takeCash, "Trade cash");
        }

        offer.giveProperties.forEach((propertyId) => {
          stateAfter = {
            ...stateAfter,
            players: stateAfter.players.map((player) => {
              if (player.id === offer.fromPlayerId) {
                return {
                  ...player,
                  properties: player.properties.filter((id) => id !== propertyId),
                };
              }
              return player;
            }),
          };
          stateAfter = grantPropertyToPlayer(stateAfter, offer.toPlayerId, propertyId);
        });

        offer.takeProperties.forEach((propertyId) => {
          stateAfter = {
            ...stateAfter,
            players: stateAfter.players.map((player) => {
              if (player.id === offer.toPlayerId) {
                return {
                  ...player,
                  properties: player.properties.filter((id) => id !== propertyId),
                };
              }
              return player;
            }),
          };
          stateAfter = grantPropertyToPlayer(stateAfter, offer.fromPlayerId, propertyId);
        });

        setStatusMessage(`Trade between ${proposer?.name ?? "Player"} and ${recipient.name} completed.`);
        return {
          ...stateAfter,
          log: withLog(
            stateAfter,
            `Trade executed between ${proposer?.name ?? offer.fromPlayerId} and ${recipient.name}.`,
          ),
        };
      });
    },
    [],
  );

  const handleEndTurn = useCallback(() => {
    if (!gameState) return;
    const promptType = gameState.prompt?.type;
    if (promptType === "purchase") {
      handleDeclinePurchase();
    } else {
      nextTurn();
    }
  }, [gameState, nextTurn, handleDeclinePurchase]);

  useEffect(() => {
    if (!gameState) return;
    const player = gameState.players.find((entry) => entry.id === gameState.activePlayerId);
    if (!player || player.kind !== "ai" || gameState.phase !== "awaitingRoll" || player.isBankrupt) {
      return;
    }

    const playTurn = async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      handleRoll();
    };

    playTurn();
  }, [gameState, handleRoll]);

  useEffect(() => {
    if (!gameState) return;
    const player = activePlayer;
    if (!player || player.kind !== "ai" || player.isBankrupt) return;

    if (gameState.phase === "awaitingEnd") {
      const process = async () => {
        if (player.cash < 0 && chooseToSell(player, player.difficulty ?? "easy", Math.abs(player.cash))) {
          const property = pickPropertyToSell(player, gameState.board);
          if (property) {
            setGameState((previous) =>
              previous ? sellPropertyToBank(previous, player.id, property.id) : previous,
            );
            setStatusMessage(`${player.name} liquidated ${property.shortName}.`);
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 600));
        nextTurn();
      };
      process();
    }
  }, [gameState, activePlayer, nextTurn]);

  const canRoll = gameState?.phase === "awaitingRoll" && activePlayer?.kind === "human";
  const canBuy = gameState?.phase === "awaitingDecision" && activePlayer?.kind === "human";
  const canEnd =
    !!gameState &&
    gameState.phase !== "moving" &&
    gameState.phase !== "awaitingRoll" &&
    (activePlayer?.kind === "human" || gameState.phase === "awaitingDecision");
  const canSell = !!activePlayer && activePlayer.kind === "human" && activePlayer.properties.length > 0;
  const canTrade = !!activePlayer && activePlayer.kind === "human" && (gameState?.players.length ?? 0) > 1;

  if (showSetup) {
    return <SetupScreen boards={boardDefinitions} characters={characters} onStart={startGame} />;
  }

  if (!gameState || !currentBoard || !activePlayer) {
    return null;
  }

  const prompt = gameState.prompt;

  return (
    <div
      className="min-h-screen bg-slate-950 text-white"
      style={{
        backgroundImage:
          "radial-gradient(at 20% 20%, rgba(79,70,229,0.35) 0px, transparent 60%), radial-gradient(at 80% 0%, rgba(236,72,153,0.3) 0px, transparent 55%), radial-gradient(at 50% 100%, rgba(14,165,233,0.35) 0px, transparent 55%)",
      }}
    >
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-6 py-10 lg:flex-row">
        <div className="flex-1 space-y-6">
          <Board board={currentBoard} players={gameState.players} activePlayerId={gameState.activePlayerId} />
          {gameState.phase === "gameOver" && (
            <div className="rounded-3xl border border-emerald-400/40 bg-emerald-500/20 px-6 py-4 text-center text-lg font-semibold text-emerald-100 shadow-xl">
              {gameState.players.find((player) => player.id === gameState.winnerId)?.name} owns the city!
            </div>
          )}
          <ControlPanel
            canRoll={!!canRoll}
            canEnd={!!canEnd}
            canBuy={!!canBuy}
            canSell={!!canSell}
            canTrade={!!canTrade}
            onRoll={handleRoll}
            onEnd={handleEndTurn}
            onBuy={handleBuy}
            onSell={() => setSellOpen(true)}
            onTrade={() => setTradeOpen(true)}
            dice={gameState.dice}
            message={statusMessage}
          />
          {prompt?.type === "purchase" && (
            <div className="rounded-3xl border border-amber-400/40 bg-amber-500/10 px-5 py-4 text-sm text-amber-100 shadow-lg">
              Would you like to buy{" "}
              {getSpaceById(currentBoard, prompt.payload.spaceId)?.name ?? "this property"}?
              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  className="rounded-full bg-emerald-500 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-900 shadow-lg"
                  onClick={handleBuy}
                >
                  Buy
                </button>
                <button
                  type="button"
                  className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white/80"
                  onClick={handleDeclinePurchase}
                >
                  Decline
                </button>
              </div>
            </div>
          )}
        </div>
        <aside className="flex w-full flex-col gap-6 lg:max-w-sm">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur">
            <h2 className="text-sm font-semibold uppercase tracking-[0.4em] text-white/60">
              Turn Overview
            </h2>
            <div className="mt-4 space-y-4">
              {gameState.players.map((player) => (
                <PlayerPanel
                  key={player.id}
                  player={player}
                  board={currentBoard}
                  isActive={player.id === gameState.activePlayerId}
                />
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.4em] text-white/60">
              Event Log
            </h2>
            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-2 text-xs text-white/70">
              {gameState.log.map((entry, index) => (
                <div
                  key={entry.id + index}
                  className="rounded-2xl bg-white/5 px-3 py-2 shadow-inner"
                >
                  <p className="font-semibold text-white/80">Turn {entry.turn}</p>
                  <p>{entry.message}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-white/70">
            <h2 className="text-sm font-semibold uppercase tracking-[0.4em] text-white/60">
              Net Worth
            </h2>
            <div className="mt-3 space-y-3 text-xs">
              {gameState.players.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between rounded-2xl bg-black/30 px-3 py-2"
                >
                  <span className="font-semibold text-white/80">{player.name}</span>
                  <span className="font-mono text-white/70">
                    ${calculateNetWorth(player, currentBoard)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <TradeModal
        isOpen={tradeOpen}
        board={currentBoard}
        players={gameState.players}
        currentPlayer={activePlayer}
        onClose={() => setTradeOpen(false)}
        onSubmit={(offer) => {
          handleTradeSubmit(offer);
          setTradeOpen(false);
        }}
      />

      {sellOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4 py-8 backdrop-blur">
          <div className="relative w-full max-w-xl rounded-3xl border border-white/10 bg-slate-950/95 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSellOpen(false)}
              className="absolute right-5 top-5 rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-wide text-white/70"
            >
              Close
            </button>
            <h2 className="text-xl font-semibold text-white">Sell Property</h2>
            <p className="mt-2 text-sm text-white/60">
              Liquidate a property back to the bank for half of its cost.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {activePlayer.properties.map((propertyId) => {
                const space = getSpaceById(currentBoard, propertyId);
                if (!space) return null;
                return (
                  <button
                    type="button"
                    key={propertyId}
                    onClick={() => {
                      handleSell(propertyId);
                      setSellOpen(false);
                    }}
                    className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm text-white/70 transition hover:-translate-y-1 hover:border-emerald-400/60 hover:text-white shadow-lg"
                  >
                    <span className="block text-base font-semibold text-white">
                      {space.name}
                    </span>
                    <span className="text-xs uppercase tracking-wide text-white/50">
                      Receive ${Math.floor((space.cost ?? 0) / 2)}
                    </span>
                  </button>
                );
              })}
            </div>
            {activePlayer.properties.length === 0 && (
              <p className="mt-4 text-xs text-white/50">No properties to sell.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
