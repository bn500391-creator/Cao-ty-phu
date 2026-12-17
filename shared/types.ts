export type TileType =
  | 'go'
  | 'property'
  | 'station'
  | 'utility'
  | 'chance'
  | 'community'
  | 'tax'
  | 'jail'
  | 'go_to_jail'
  | 'tournament'
  | 'travel';

export type ColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export type TokenType =
  | 'car'
  | 'hat'
  | 'duck'
  | 'rocket'
  | 'dog'
  | 'diamond'
  | 'cat'
  | 'rabbit'
  | 'panda'
  | 'frog'
  | 'dragon'
  | 'unicorn'
  | 'fox';

export interface Spectator {
  id: string;
  name: string;
  connected: boolean;
}

export interface BoardTile {
  id: number;
  name: string;
  shortName: string;
  type: TileType;
  colorGroup?: ColorGroup;
  price?: number;
  houseCost?: number;
  /** [base, 1 house, 2 houses, 3 houses, 4 houses, hotel] */
  rents?: [number, number, number, number, number, number];
  taxAmount?: number;
  subtitle?: string;
}

export interface PropertyState {
  ownerId: string | null;
  /** 0 = no houses, 1..4 = houses, 5 = hotel */
  houses: number;
  mortgaged: boolean;
  /** Player's lapsCompleted value when this tile was last upgraded */
  lastBuiltLap?: number;
}

export type CardEffect =
  | 'gain'
  | 'pay'
  | 'pay_each'
  | 'collect_each'
  | 'move_to'
  | 'move_rel'
  | 'go_to_jail'
  | 'jail_free'
  | 'repairs';

export interface GameCard {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  effect: CardEffect;
  amount?: number;
  targetTile?: number;
  houseRepair?: number;
  hotelRepair?: number;
}

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  color: string;
  token: TokenType;
  team: 1 | 2;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
  doublesCount: number;
  lapsCompleted: number;
}

export type GameMode = 'solo' | 'team_2v2';

export type TurnPhase =
  | 'waiting_roll'
  | 'awaiting_buy'
  | 'awaiting_upgrade'
  | 'awaiting_buyout'
  | 'awaiting_travel'
  | 'awaiting_festival'
  | 'awaiting_debt'
  | 'ready_end_turn'
  | 'game_over';

export type WinReason =
  | 'last_standing'
  | 'monopoly_3'
  | 'all_stations'
  | 'team_eliminated'
  | 'team_monopoly_3'
  | 'team_stations';

export interface DiceRollInfo {
  d1: number;
  d2: number;
  isDouble: boolean;
  rollSeq: number;
  playerId: string;
  fromPos: number;
  toPos: number;
  passedGo: boolean;
}

export interface PendingCardModal {
  seq: number;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  playerId: string;
  playerName: string;
}

export interface RentPaymentInfo {
  seq: number;
  tileId: number;
  payerId: string;
  payerName: string;
  ownerId: string;
  ownerName: string;
  amount: number;
  isFestival: boolean;
}

export interface GameLogEntry {
  id: string;
  timestamp: number;
  text: string;
  tone: 'info' | 'money' | 'danger' | 'card' | 'win';
}

export interface ReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  emoji: string;
  text?: string;
  timestamp: number;
}

export interface RoomState {
  roomCode: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'finished';
  gameMode: GameMode;
  startingMoney: number;
  diceCount: 1 | 2;
  players: Player[];
  spectators: Spectator[];
  currentTurnIndex: number;
  phase: TurnPhase;
  extraRoll: boolean;
  properties: Record<number, PropertyState>;
  freeParkingPot: number;
  festivalTileId: number | null;
  turnTimerEnabled: boolean;
  turnDeadline: number | null;
  lastDice: DiceRollInfo | null;
  lastCard: PendingCardModal | null;
  lastRent: RentPaymentInfo | null;
  pendingTileId: number | null;
  winnerId: string | null;
  winningTeam: 1 | 2 | null;
  winReason: WinReason | null;
  logs: GameLogEntry[];
}
