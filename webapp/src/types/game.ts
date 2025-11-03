export type SpaceType =
  | "go"
  | "property"
  | "railroad"
  | "utility"
  | "tax"
  | "chance"
  | "community"
  | "jail"
  | "freeParking"
  | "goToJail";

export type Difficulty = "easy" | "medium" | "hard";

export type PlayerKind = "human" | "ai";

export type GamePhase =
  | "awaitingRoll"
  | "moving"
  | "resolvingSpace"
  | "awaitingDecision"
  | "awaitingEnd"
  | "gameOver";

export interface BoardTheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  border: string;
  panel: string;
}

export interface BoardSpace {
  id: string;
  index: number;
  name: string;
  shortName: string;
  type: SpaceType;
  color?: string;
  cost?: number;
  rent?: number;
  rentSet?: number[];
  description?: string;
  image?: string;
  taxAmount?: number;
  cardType?: "chance" | "community";
  targetIndex?: number;
  cashDelta?: number;
  group?: string;
}

export interface BoardDefinition {
  id: string;
  name: string;
  tagline: string;
  description: string;
  theme: BoardTheme;
  spaces: BoardSpace[];
}

export interface Card {
  id: string;
  title: string;
  description: string;
  effect: CardEffect;
  flavor?: string;
}

export type CardEffect =
  | { type: "cash"; amount: number }
  | { type: "move"; index: number }
  | { type: "moveNearest"; spaceTypes: SpaceType[]; rentMultiplier?: number }
  | { type: "jail" }
  | { type: "jailFree" }
  | { type: "repairs"; houseCost: number; hotelCost: number }
  | { type: "advanceToGo" }
  | { type: "collectFromPlayers"; amount: number }
  | { type: "payPlayers"; amount: number }
  | { type: "slide"; amount: number };

export interface Player {
  id: string;
  name: string;
  kind: PlayerKind;
  difficulty?: Difficulty;
  position: number;
  cash: number;
  properties: string[];
  jailedTurns: number;
  jailFreeCards: number;
  isBankrupt: boolean;
  characterId: CharacterId;
  color: string;
  isMoving?: boolean;
}

export interface TradeOffer {
  fromPlayerId: string;
  toPlayerId: string;
  giveCash: number;
  takeCash: number;
  giveProperties: string[];
  takeProperties: string[];
  message?: string;
}

export interface PendingPrompt {
  type: "purchase" | "tradeResponse" | "card" | "decision" | "notification";
  payload?: any;
}

export interface LogEntry {
  id: string;
  message: string;
  turn: number;
  timestamp: number;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  description: string;
  color: string;
  animationClass: string;
  icon: string;
}

export type CharacterId =
  | "wanderer"
  | "tycoon"
  | "astral"
  | "neon"
  | "royal"
  | "gear";

export interface GameSettings {
  boardId: string;
  aiCount: number;
  aiDifficulties: Difficulty[];
  humanCharacter: CharacterId;
  aiCharacters: CharacterId[];
}

export interface GameState {
  board: BoardDefinition;
  players: Player[];
  phase: GamePhase;
  activePlayerId: string;
  dice?: [number, number];
  turn: number;
  log: LogEntry[];
  prompt?: PendingPrompt;
  trade?: TradeOffer;
  winnerId?: string;
  upcomingCard?: { card: Card; type: "chance" | "community" };
  lastAction?: string;
  doubleRolls: number;
}

export interface DiceResult {
  value: number;
  pair: [number, number];
  isDouble: boolean;
}
