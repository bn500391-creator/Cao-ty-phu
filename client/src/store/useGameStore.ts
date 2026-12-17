import { io, Socket } from 'socket.io-client';
import { create } from 'zustand';
import { BOARD_TILES, GO_SALARY } from '../../../shared/boardData';
import { getMortgageValue } from '../../../shared/rules';
import { GameMode, ReactionEvent, RoomState, TokenType } from '../../../shared/types';
import { soundEngine } from '../utils/sound';

export interface BoardVisualEffect {
  id: string;
  tileId: number;
  kind: 'buy' | 'buyout' | 'build' | 'sell' | 'go_bonus' | 'rent';
  label: string;
  sublabel?: string;
  color: string;
  createdAt: number;
}

export interface GoBonusBanner {
  id: string;
  playerName: string;
  playerColor: string;
  amount: number;
  unlockedRound2: boolean;
}

export interface RentBanner {
  id: string;
  tileId: number;
  tileName: string;
  payerId: string;
  payerName: string;
  ownerId: string;
  ownerName: string;
  amount: number;
  isFestival: boolean;
}

function getSessionId(): string {
  const key = 'ctp_session_id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

interface GameStore {
  socket: Socket | null;
  connected: boolean;
  room: RoomState | null;
  myPlayerId: string | null;
  error: string | null;
  selectedTileId: number | null;
  boardView: '2d' | '3d';
  fixedCamera: boolean;
  cameraResetTrigger: number;
  muted: boolean;
  reactionsByPlayer: Record<string, ReactionEvent>;
  spectatorReaction: ReactionEvent | null;
  boardEffects: BoardVisualEffect[];
  goBanner: GoBonusBanner | null;
  rentBanner: RentBanner | null;
  dismissedCardSeq: number;

  connect: () => void;
  clearError: () => void;
  setSelectedTileId: (tileId: number | null) => void;
  toggleBoardView: () => void;
  toggleFixedCamera: () => void;
  triggerCameraReset: () => void;
  toggleMute: () => void;
  dismissCardModal: (seq: number) => void;

  createRoom: (playerName: string) => Promise<void>;
  joinRoom: (roomCode: string, playerName: string, asSpectator?: boolean) => Promise<void>;
  switchRole: () => void;
  updateSetup: (updates: { name?: string; color?: string; token?: TokenType }) => void;
  toggleTurnTimer: () => void;
  updateLobbySettings: (settings: {
    gameMode?: GameMode;
    startingMoney?: number;
    diceCount?: 1 | 2;
  }) => void;
  setPlayerTeam: (targetId: string, team: 1 | 2) => void;
  addBot: () => void;
  removePlayer: (targetId: string) => void;
  startGame: () => Promise<void>;
  restartLobby: () => void;
  convertDisconnectedToBot: (targetId: string) => void;

  rollDice: () => void;
  payBail: () => void;
  useJailCard: () => void;
  buyProperty: () => void;
  passProperty: () => void;
  upgradeProperty: () => void;
  passUpgrade: () => void;
  buyoutProperty: () => void;
  passBuyout: () => void;
  travelToTile: (tileId: number) => void;
  passTravel: () => void;
  chooseFestivalTile: (tileId: number) => void;
  passFestival: () => void;
  buildHouse: (tileId: number) => void;
  sellHouse: (tileId: number) => void;
  mortgageProperty: (tileId: number) => void;
  unmortgageProperty: (tileId: number) => void;
  declareBankruptcy: () => void;
  endTurn: () => void;
  sendReaction: (emoji: string, text?: string) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  socket: null,
  connected: false,
  room: null,
  myPlayerId: null,
  error: null,
  selectedTileId: null,
  boardView: '2d',
  fixedCamera: true,
  cameraResetTrigger: 0,
  muted: false,
  reactionsByPlayer: {},
  spectatorReaction: null,
  boardEffects: [],
  goBanner: null,
  rentBanner: null,
  dismissedCardSeq: 0,

  connect: () => {
    if (get().socket) return;
    const socket = io({
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      set({ connected: true });
      const savedRoom = sessionStorage.getItem('ctp_room_code');
      const savedName = sessionStorage.getItem('ctp_player_name') || 'Người chơi';
      if (savedRoom && !get().room) {
        socket.emit(
          'room:join',
          { roomCode: savedRoom, playerName: savedName, sessionId: getSessionId() },
          (res: { ok: boolean; playerId?: string }) => {
            if (res.ok && res.playerId) {
              set({ myPlayerId: res.playerId });
            } else {
              sessionStorage.removeItem('ctp_room_code');
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      const prevRoom = get().room;
      const newEffects: BoardVisualEffect[] = [];
      let nextGoBanner: GoBonusBanner | null = null;
      let nextRentBanner: RentBanner | null = null;
      const now = Date.now();

      if (prevRoom && prevRoom.status === 'playing' && nextRoom.status === 'playing') {
        if (nextRoom.lastDice?.rollSeq !== prevRoom.lastDice?.rollSeq && nextRoom.lastDice) {
          soundEngine.playDiceRoll();
        }
        if (nextRoom.lastCard?.seq !== prevRoom.lastCard?.seq && nextRoom.lastCard) {
          soundEngine.playCard();
        }

        // 0. Detect Rent Payment (đạp trúng đất người khác bị trừ tiền)
        if (
          nextRoom.lastRent &&
          nextRoom.lastRent.seq !== prevRoom.lastRent?.seq
        ) {
          const r = nextRoom.lastRent;
          const rentTile = BOARD_TILES[r.tileId];
          soundEngine.playRentPaid();
          newEffects.push({
            id: `rent-${now}-${r.seq}`,
            tileId: r.tileId,
            kind: 'rent',
            label: `-${r.amount}M`,
            sublabel: `${r.payerName} ➔ ${r.ownerName}`,
            color: '#EF4444',
            createdAt: now,
          });
          nextRentBanner = {
            id: `rentban-${now}-${r.seq}`,
            tileId: r.tileId,
            tileName: rentTile?.name ?? '',
            payerId: r.payerId,
            payerName: r.payerName,
            ownerId: r.ownerId,
            ownerName: r.ownerName,
            amount: r.amount,
            isFestival: r.isFestival,
          };
        }

        // 1. Detect passing/landing on Khởi Hành (+200M)
        for (const np of nextRoom.players) {
          const pp = prevRoom.players.find((p) => p.id === np.id);
          if (pp && np.lapsCompleted > pp.lapsCompleted) {
            soundEngine.playCash();
            newEffects.push({
              id: `go-${now}-${np.id}`,
              tileId: 0,
              kind: 'go_bonus',
              label: `+${GO_SALARY}M`,
              sublabel: np.name,
              color: '#10B981',
              createdAt: now,
            });
            nextGoBanner = {
              id: `goban-${now}-${np.id}`,
              playerName: np.name,
              playerColor: np.color,
              amount: GO_SALARY,
              unlockedRound2: pp.lapsCompleted === 0 && np.lapsCompleted >= 1,
            };
          }
        }

        // 2. Detect Buy, Buyout, Build, Sell House, Mortgage
        for (const tile of BOARD_TILES) {
          const prevProp = prevRoom.properties[tile.id];
          const nextProp = nextRoom.properties[tile.id];
          if (!prevProp || !nextProp) continue;

          if (prevProp.ownerId === null && nextProp.ownerId !== null) {
            const owner = nextRoom.players.find((p) => p.id === nextProp.ownerId);
            soundEngine.playBuy();
            newEffects.push({
              id: `buy-${now}-${tile.id}`,
              tileId: tile.id,
              kind: 'buy',
              label: 'ĐÃ MUA!',
              sublabel: tile.price ? `-${tile.price}M` : undefined,
              color: owner?.color ?? '#F59E0B',
              createdAt: now,
            });
          } else if (
            prevProp.ownerId !== null &&
            nextProp.ownerId !== null &&
            prevProp.ownerId !== nextProp.ownerId
          ) {
            const owner = nextRoom.players.find((p) => p.id === nextProp.ownerId);
            soundEngine.playBuy();
            newEffects.push({
              id: `buyout-${now}-${tile.id}`,
              tileId: tile.id,
              kind: 'buyout',
              label: 'MUA LẠI!',
              sublabel: owner?.name,
              color: owner?.color ?? '#F97316',
              createdAt: now,
            });
          } else if (nextProp.houses > prevProp.houses && nextProp.ownerId) {
            const owner = nextRoom.players.find((p) => p.id === nextProp.ownerId);
            soundEngine.playBuy();
            newEffects.push({
              id: `build-${now}-${tile.id}`,
              tileId: tile.id,
              kind: 'build',
              label: nextProp.houses >= 5 ? '🏨 KHÁCH SẠN!' : `🏠 +NHÀ CẤP ${nextProp.houses}`,
              color: owner?.color ?? '#22C55E',
              createdAt: now,
            });
          } else if (nextProp.houses < prevProp.houses && nextProp.ownerId !== null) {
            const refund = tile.houseCost ? Math.floor(tile.houseCost / 2) : 0;
            soundEngine.playCash();
            newEffects.push({
              id: `sellh-${now}-${tile.id}`,
              tileId: tile.id,
              kind: 'sell',
              label: 'BÁN NHÀ',
              sublabel: refund ? `+${refund}M` : undefined,
              color: '#F59E0B',
              createdAt: now,
            });
          } else if (!prevProp.mortgaged && nextProp.mortgaged && tile.price) {
            soundEngine.playCash();
            newEffects.push({
              id: `mort-${now}-${tile.id}`,
              tileId: tile.id,
              kind: 'sell',
              label: 'THẾ CHẤP',
              sublabel: `+${getMortgageValue(tile.price)}M`,
              color: '#F43F5E',
              createdAt: now,
            });
          }
        }
      }

      if (prevRoom && nextRoom.winnerId && !prevRoom.winnerId) {
        soundEngine.playWin();
      }

      if (newEffects.length > 0) {
        set((state) => ({
          room: nextRoom,
          boardEffects: [...state.boardEffects, ...newEffects],
          ...(nextGoBanner ? { goBanner: nextGoBanner } : {}),
          ...(nextRentBanner ? { rentBanner: nextRentBanner } : {}),
        }));
        setTimeout(() => {
          const ids = new Set(newEffects.map((e) => e.id));
          set((state) => ({
            boardEffects: state.boardEffects.filter((e) => !ids.has(e.id)),
          }));
        }, 3500);
        if (nextGoBanner) {
          const bannerId = nextGoBanner.id;
          setTimeout(() => {
            set((state) =>
              state.goBanner?.id === bannerId ? { goBanner: null } : {}
            );
          }, 3000);
        }
        if (nextRentBanner) {
          const rentId = nextRentBanner.id;
          setTimeout(() => {
            set((state) =>
              state.rentBanner?.id === rentId ? { rentBanner: null } : {}
            );
          }, 3800);
        }
      } else {
        set({ room: nextRoom });
      }
    });

    socket.on('room:reaction', (event: ReactionEvent) => {
      const isSpec = get().room?.spectators.some((s) => s.id === event.playerId);
      set((state) => ({
        reactionsByPlayer: {
          ...state.reactionsByPlayer,
          [event.playerId]: event,
        },
        ...(isSpec ? { spectatorReaction: event } : {}),
      }));
      setTimeout(() => {
        set((state) => {
          const cur = state.reactionsByPlayer[event.playerId];
          const copy = { ...state.reactionsByPlayer };
          if (cur && cur.id === event.id) {
            delete copy[event.playerId];
          }
          return {
            reactionsByPlayer: copy,
            spectatorReaction:
              state.spectatorReaction?.id === event.id ? null : state.spectatorReaction,
          };
        });
      }, 3600);
    });

    set({ socket });
  },

  clearError: () => set({ error: null }),
  setSelectedTileId: (tileId) => set({ selectedTileId: tileId }),
  toggleBoardView: () =>
    set((s) => ({ boardView: s.boardView === '2d' ? '3d' : '2d' })),
  toggleFixedCamera: () => set((s) => ({ fixedCamera: !s.fixedCamera })),
  triggerCameraReset: () => set((s) => ({ cameraResetTrigger: s.cameraResetTrigger + 1 })),
  toggleMute: () =>
    set((s) => {
      const next = !s.muted;
      soundEngine.muted = next;
      return { muted: next };
    }),
  dismissCardModal: (seq) => set({ dismissedCardSeq: seq }),

  createRoom: async (playerName) => {
    const socket = get().socket;
    if (!socket) return;
    const clean = playerName.trim() || 'Tỷ Phú 1';
    sessionStorage.setItem('ctp_player_name', clean);

    await new Promise<void>((resolve) => {
      socket.emit(
        'room:create',
        { playerName: clean, sessionId: getSessionId() },
        (res: { ok: boolean; roomCode?: string; playerId?: string; error?: string }) => {
          if (res.ok && res.roomCode && res.playerId) {
            sessionStorage.setItem('ctp_room_code', res.roomCode);
            const url = new URL(window.location.href);
            url.searchParams.set('room', res.roomCode);
            window.history.replaceState({}, '', url.toString());
            set({ myPlayerId: res.playerId, error: null });
          } else {
            set({ error: res.error ?? 'Không tạo được phòng.' });
          }
          resolve();
        }
      );
    });
  },

  joinRoom: async (roomCode, playerName, asSpectator = false) => {
    const socket = get().socket;
    if (!socket) return;
    const clean = playerName.trim() || (asSpectator ? 'Khán giả' : 'Tỷ Phú');
    sessionStorage.setItem('ctp_player_name', clean);

    await new Promise<void>((resolve) => {
      socket.emit(
        'room:join',
        {
          roomCode: roomCode.trim().toUpperCase(),
          playerName: clean,
          sessionId: getSessionId(),
          asSpectator,
        },
        (res: { ok: boolean; roomCode?: string; playerId?: string; error?: string }) => {
          if (res.ok && res.roomCode && res.playerId) {
            sessionStorage.setItem('ctp_room_code', res.roomCode);
            const url = new URL(window.location.href);
            url.searchParams.set('room', res.roomCode);
            window.history.replaceState({}, '', url.toString());
            set({ myPlayerId: res.playerId, error: null });
          } else {
            set({ error: res.error ?? 'Không vào được phòng.' });
          }
          resolve();
        }
      );
    });
  },

  switchRole: () => get().socket?.emit('lobby:switchRole'),

  updateSetup: (updates) => get().socket?.emit('lobby:updateSetup', updates),
  toggleTurnTimer: () => get().socket?.emit('lobby:toggleTimer'),
  updateLobbySettings: (settings) => get().socket?.emit('lobby:updateSettings', settings),
  setPlayerTeam: (targetId, team) => get().socket?.emit('lobby:setTeam', { targetId, team }),
  addBot: () => get().socket?.emit('lobby:addBot'),
  removePlayer: (targetId) => get().socket?.emit('lobby:removePlayer', { targetId }),
  startGame: async () => {
    const socket = get().socket;
    if (!socket) return;
    await new Promise<void>((resolve) => {
      socket.emit('lobby:start', (res: { ok: boolean; error?: string }) => {
        if (!res.ok) set({ error: res.error ?? 'Chưa bắt đầu được.' });
        resolve();
      });
    });
  },
  restartLobby: () => get().socket?.emit('game:restartLobby'),
  convertDisconnectedToBot: (targetId) => get().socket?.emit('game:convertBot', { targetId }),

  rollDice: () => get().socket?.emit('game:roll'),
  payBail: () => {
    soundEngine.playCash();
    get().socket?.emit('game:payBail');
  },
  useJailCard: () => {
    soundEngine.playCard();
    get().socket?.emit('game:useJailCard');
  },
  buyProperty: () => {
    soundEngine.playBuy();
    get().socket?.emit('game:buy');
  },
  passProperty: () => get().socket?.emit('game:pass'),
  upgradeProperty: () => {
    soundEngine.playBuy();
    get().socket?.emit('game:upgrade');
  },
  passUpgrade: () => get().socket?.emit('game:passUpgrade'),
  buyoutProperty: () => {
    soundEngine.playBuy();
    get().socket?.emit('game:buyout');
  },
  passBuyout: () => get().socket?.emit('game:passBuyout'),
  travelToTile: (tileId) => {
    soundEngine.playCard();
    get().socket?.emit('game:travel', { tileId });
  },
  passTravel: () => get().socket?.emit('game:passTravel'),
  chooseFestivalTile: (tileId) => {
    soundEngine.playBuy();
    get().socket?.emit('game:chooseFestival', { tileId });
  },
  passFestival: () => get().socket?.emit('game:passFestival'),
  buildHouse: (tileId) => {
    soundEngine.playBuy();
    get().socket?.emit('game:buildHouse', { tileId });
  },
  sellHouse: (tileId) => {
    soundEngine.playCash();
    get().socket?.emit('game:sellHouse', { tileId });
  },
  mortgageProperty: (tileId) => {
    soundEngine.playCash();
    get().socket?.emit('game:mortgage', { tileId });
  },
  unmortgageProperty: (tileId) => {
    soundEngine.playBuy();
    get().socket?.emit('game:unmortgage', { tileId });
  },
  declareBankruptcy: () => {
    soundEngine.playAlert();
    get().socket?.emit('game:bankrupt');
  },
  endTurn: () => get().socket?.emit('game:endTurn'),
  sendReaction: (emoji, text) => get().socket?.emit('game:react', { emoji, text }),
}));
