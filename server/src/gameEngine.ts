import {
  BOARD_TILES,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  GO_SALARY,
  JAIL_BAIL,
  JAIL_TILE_ID,
  PLAYER_COLORS,
  STARTING_MONEY,
  TOKEN_OPTIONS,
} from '../../shared/boardData.js';
import {
  calculateRent,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  countCompletedMonopolies,
  countOwnedStations,
  countTeamMonopolies,
  countTeamStations,
  getBuyoutCost,
  getMortgageValue,
  getUnmortgageCost,
  ownsFullColorGroup,
} from '../../shared/rules.js';
import {
  GameCard,
  GameLogEntry,
  GameMode,
  Player,
  PropertyState,
  RoomState,
  TokenType,
} from '../../shared/types.js';

const BOT_NAMES = ['Bot Tỷ Phú', 'Bot Cá Mập', 'Bot Trà Đá', 'Bot Đại Gia'];
const TURN_DURATION_MS = 45000;

interface InternalRoom {
  state: RoomState;
  socketMap: Map<string, string>; // playerId -> socketId
  sessionMap: Map<string, string>; // sessionId -> playerId
  chanceDeck: GameCard[];
  communityDeck: GameCard[];
  rollSeq: number;
  cardSeq: number;
  rentSeq: number;
  botTimer: ReturnType<typeof setTimeout> | null;
  turnTimeoutTimer: ReturnType<typeof setTimeout> | null;
  lastTurnKey: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeRoomCode(existing: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function createInitialProperties(): Record<number, PropertyState> {
  const props: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (tile.type === 'property' || tile.type === 'station' || tile.type === 'utility') {
      props[tile.id] = { ownerId: null, houses: 0, mortgaged: false };
    }
  }
  return props;
}

function addLog(room: RoomState, text: string, tone: GameLogEntry['tone'] = 'info') {
  room.logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    text,
    tone,
  });
  if (room.logs.length > 50) {
    room.logs.length = 50;
  }
}

function pickUnusedColor(players: Player[]): string {
  const used = new Set(players.map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[players.length % PLAYER_COLORS.length];
}

function pickUnusedToken(players: Player[]): TokenType {
  const used = new Set(players.map((p) => p.token));
  return TOKEN_OPTIONS.find((t) => !used.has(t.id))?.id ?? TOKEN_OPTIONS[players.length % TOKEN_OPTIONS.length].id;
}

export class GameManager {
  private rooms = new Map<string, InternalRoom>();
  private onRoomUpdated: (room: RoomState) => void;

  constructor(onRoomUpdated: (room: RoomState) => void) {
    this.onRoomUpdated = onRoomUpdated;
  }

  getRoomState(roomCode: string): RoomState | null {
    return this.rooms.get(roomCode.toUpperCase())?.state ?? null;
  }

  findPlayerBySocket(socketId: string): { roomCode: string; playerId: string } | null {
    for (const [code, internal] of this.rooms.entries()) {
      for (const [pid, sid] of internal.socketMap.entries()) {
        if (sid === socketId) return { roomCode: code, playerId: pid };
      }
    }
    return null;
  }

  createRoom(
    playerName: string,
    sessionId: string,
    socketId: string
  ): { room: RoomState; playerId: string } {
    const code = makeRoomCode(new Set(this.rooms.keys()));
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const cleanName = playerName.trim().slice(0, 18) || 'Tỷ Phú 1';

    const host: Player = {
      id: playerId,
      name: cleanName,
      isBot: false,
      connected: true,
      color: PLAYER_COLORS[0],
      token: TOKEN_OPTIONS[0].id,
      team: 1,
      money: STARTING_MONEY,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      bankrupt: false,
      doublesCount: 0,
      lapsCompleted: 0,
    };

    const state: RoomState = {
      roomCode: code,
      hostId: playerId,
      status: 'lobby',
      gameMode: 'solo',
      startingMoney: STARTING_MONEY,
      diceCount: 2,
      players: [host],
      spectators: [],
      currentTurnIndex: 0,
      phase: 'waiting_roll',
      extraRoll: false,
      properties: createInitialProperties(),
      freeParkingPot: 0,
      festivalTileId: null,
      turnTimerEnabled: true,
      turnDeadline: null,
      lastDice: null,
      lastCard: null,
      lastRent: null,
      pendingTileId: null,
      winnerId: null,
      winningTeam: null,
      winReason: null,
      logs: [],
    };
    addLog(state, `${cleanName} đã mở phòng ${code}.`, 'info');

    const internal: InternalRoom = {
      state,
      socketMap: new Map([[playerId, socketId]]),
      sessionMap: new Map([[sessionId, playerId]]),
      chanceDeck: shuffle(CHANCE_CARDS),
      communityDeck: shuffle(COMMUNITY_CARDS),
      rollSeq: 0,
      cardSeq: 0,
      rentSeq: 0,
      botTimer: null,
      turnTimeoutTimer: null,
      lastTurnKey: '',
    };

    this.rooms.set(code, internal);
    return { room: state, playerId };
  }

  joinRoom(
    roomCode: string,
    playerName: string,
    sessionId: string,
    socketId: string,
    asSpectator = false
  ): { ok: true; room: RoomState; playerId: string } | { ok: false; error: string } {
    const code = roomCode.trim().toUpperCase();
    const internal = this.rooms.get(code);
    if (!internal) {
      return { ok: false, error: `Không tìm thấy phòng "${code}".` };
    }

    const existingPid = internal.sessionMap.get(sessionId);
    if (existingPid) {
      const existingPlayer = internal.state.players.find((p) => p.id === existingPid);
      if (existingPlayer) {
        existingPlayer.connected = true;
        existingPlayer.isBot = false;
        internal.socketMap.set(existingPid, socketId);
        addLog(internal.state, `${existingPlayer.name} đã kết nối lại.`, 'info');
        this.emitAndScheduleBot(internal);
        return { ok: true, room: internal.state, playerId: existingPid };
      }
      const existingSpec = internal.state.spectators.find((s) => s.id === existingPid);
      if (existingSpec) {
        existingSpec.connected = true;
        internal.socketMap.set(existingPid, socketId);
        this.onRoomUpdated(internal.state);
        return { ok: true, room: internal.state, playerId: existingPid };
      }
    }

    const cleanName =
      playerName.trim().slice(0, 18) ||
      (asSpectator ? `Khán giả ${internal.state.spectators.length + 1}` : `Tỷ Phú ${internal.state.players.length + 1}`);

    const mustSpectate =
      asSpectator || internal.state.status !== 'lobby' || internal.state.players.length >= 4;

    if (mustSpectate) {
      if (internal.state.spectators.length >= 20) {
        return { ok: false, error: 'Phòng xem đã đầy tối đa 20 khán giả.' };
      }
      const specId = `spec_${Math.random().toString(36).slice(2, 9)}`;
      internal.state.spectators.push({
        id: specId,
        name: cleanName,
        connected: true,
      });
      internal.socketMap.set(specId, socketId);
      internal.sessionMap.set(sessionId, specId);
      addLog(internal.state, `👁️ ${cleanName} đã vào xem trận đấu.`, 'info');
      this.onRoomUpdated(internal.state);
      return { ok: true, room: internal.state, playerId: specId };
    }

    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;

    const newPlayer: Player = {
      id: playerId,
      name: cleanName,
      isBot: false,
      connected: true,
      color: pickUnusedColor(internal.state.players),
      token: pickUnusedToken(internal.state.players),
      team: internal.state.players.length % 2 === 0 ? 1 : 2,
      money: internal.state.startingMoney,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      bankrupt: false,
      doublesCount: 0,
      lapsCompleted: 0,
    };

    internal.state.players.push(newPlayer);
    internal.socketMap.set(playerId, socketId);
    internal.sessionMap.set(sessionId, playerId);
    addLog(internal.state, `${cleanName} đã tham gia phòng.`, 'info');
    this.emitAndScheduleBot(internal);
    return { ok: true, room: internal.state, playerId };
  }

  switchRole(roomCode: string, requesterId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;

    const pIdx = internal.state.players.findIndex((p) => p.id === requesterId);
    if (pIdx !== -1) {
      const player = internal.state.players[pIdx];
      internal.state.players.splice(pIdx, 1);
      internal.state.spectators.push({
        id: player.id,
        name: player.name,
        connected: true,
      });
      addLog(internal.state, `👁️ ${player.name} chuyển sang chế độ Người xem.`, 'info');
      this.onRoomUpdated(internal.state);
      return;
    }

    const sIdx = internal.state.spectators.findIndex((s) => s.id === requesterId);
    if (sIdx !== -1) {
      if (internal.state.players.length >= 4) return;
      const spec = internal.state.spectators[sIdx];
      internal.state.spectators.splice(sIdx, 1);
      internal.state.players.push({
        id: spec.id,
        name: spec.name,
        isBot: false,
        connected: true,
        color: pickUnusedColor(internal.state.players),
        token: pickUnusedToken(internal.state.players),
        team: internal.state.players.length % 2 === 0 ? 1 : 2,
        money: internal.state.startingMoney,
        position: 0,
        inJail: false,
        jailTurns: 0,
        jailFreeCards: 0,
        bankrupt: false,
        doublesCount: 0,
        lapsCompleted: 0,
      });
      addLog(internal.state, `🎮 ${spec.name} đã lên bàn chơi.`, 'info');
      this.onRoomUpdated(internal.state);
    }
  }

  handleDisconnect(socketId: string) {
    const found = this.findPlayerBySocket(socketId);
    if (!found) return;
    const internal = this.rooms.get(found.roomCode);
    if (!internal) return;

    internal.socketMap.delete(found.playerId);
    const spec = internal.state.spectators.find((s) => s.id === found.playerId);
    if (spec) {
      if (internal.state.status === 'lobby') {
        internal.state.spectators = internal.state.spectators.filter((s) => s.id !== found.playerId);
        addLog(internal.state, `👁️ ${spec.name} đã rời phòng xem.`, 'info');
      } else {
        spec.connected = false;
      }
      const anyHumanLeft =
        internal.state.players.some((p) => !p.isBot && p.connected) ||
        internal.state.spectators.some((s) => s.connected);
      if (!anyHumanLeft && internal.state.status === 'lobby') {
        this.clearTimers(internal);
        this.rooms.delete(found.roomCode);
        return;
      }
      if (internal.state.hostId === found.playerId) {
        const nextHost =
          internal.state.players.find((p) => !p.isBot && p.connected) ??
          internal.state.spectators.find((s) => s.connected);
        if (nextHost) {
          internal.state.hostId = nextHost.id;
          addLog(internal.state, `${nextHost.name} trở thành chủ phòng.`, 'info');
        }
      }
      this.onRoomUpdated(internal.state);
      return;
    }

    const player = internal.state.players.find((p) => p.id === found.playerId);
    if (!player) return;

    if (internal.state.status === 'lobby') {
      internal.state.players = internal.state.players.filter((p) => p.id !== found.playerId);
      addLog(internal.state, `${player.name} đã rời phòng.`, 'info');
      const nextHuman =
        internal.state.players.find((p) => !p.isBot) ??
        internal.state.spectators.find((s) => s.connected);
      if (!nextHuman) {
        this.clearTimers(internal);
        this.rooms.delete(found.roomCode);
        return;
      }
      if (internal.state.hostId === found.playerId) {
        internal.state.hostId = nextHuman.id;
        addLog(internal.state, `${nextHuman.name} trở thành chủ phòng.`, 'info');
      }
      this.onRoomUpdated(internal.state);
    } else {
      player.connected = false;
      addLog(internal.state, `${player.name} tạm mất kết nối.`, 'danger');
      this.onRoomUpdated(internal.state);
    }
  }

  updateSetup(
    roomCode: string,
    playerId: string,
    updates: { name?: string; color?: string; token?: TokenType }
  ) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    const player = internal.state.players.find((p) => p.id === playerId);
    if (!player) return;

    if (updates.name && updates.name.trim()) {
      player.name = updates.name.trim().slice(0, 18);
    }
    if (updates.color && PLAYER_COLORS.includes(updates.color)) {
      player.color = updates.color;
    }
    if (updates.token && TOKEN_OPTIONS.some((t) => t.id === updates.token)) {
      player.token = updates.token;
    }
    this.onRoomUpdated(internal.state);
  }

  toggleTurnTimer(roomCode: string, requesterId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    if (internal.state.hostId !== requesterId) return;
    internal.state.turnTimerEnabled = !internal.state.turnTimerEnabled;
    this.onRoomUpdated(internal.state);
  }

  updateLobbySettings(
    roomCode: string,
    requesterId: string,
    settings: { gameMode?: GameMode; startingMoney?: number; diceCount?: 1 | 2 }
  ) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    if (internal.state.hostId !== requesterId) return;

    if (settings.gameMode === 'solo' || settings.gameMode === 'team_2v2') {
      internal.state.gameMode = settings.gameMode;
    }
    if (typeof settings.startingMoney === 'number' && Number.isFinite(settings.startingMoney)) {
      const clamped = Math.max(300, Math.min(50000, Math.round(settings.startingMoney)));
      internal.state.startingMoney = clamped;
      for (const p of internal.state.players) {
        p.money = clamped;
      }
    }
    if (settings.diceCount === 1 || settings.diceCount === 2) {
      internal.state.diceCount = settings.diceCount;
    }
    this.onRoomUpdated(internal.state);
  }

  setPlayerTeam(roomCode: string, requesterId: string, targetPlayerId: string, team: 1 | 2) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    if (requesterId !== targetPlayerId && internal.state.hostId !== requesterId) return;
    const target = internal.state.players.find((p) => p.id === targetPlayerId);
    if (!target || (team !== 1 && team !== 2)) return;
    target.team = team;
    this.onRoomUpdated(internal.state);
  }

  addBot(roomCode: string, requesterId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    if (internal.state.hostId !== requesterId) return;
    if (internal.state.players.length >= 4) return;

    const usedNames = new Set(internal.state.players.map((p) => p.name));
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Bot #${internal.state.players.length + 1}`;
    const bot: Player = {
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      name: botName,
      isBot: true,
      connected: true,
      color: pickUnusedColor(internal.state.players),
      token: pickUnusedToken(internal.state.players),
      team: internal.state.players.length % 2 === 0 ? 1 : 2,
      money: internal.state.startingMoney,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      bankrupt: false,
      doublesCount: 0,
      lapsCompleted: 0,
    };
    internal.state.players.push(bot);
    addLog(internal.state, `${botName} đã vào bàn chơi thử.`, 'info');
    this.onRoomUpdated(internal.state);
  }

  removePlayer(roomCode: string, requesterId: string, targetId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'lobby') return;
    if (internal.state.hostId !== requesterId || targetId === requesterId) return;
    const target = internal.state.players.find((p) => p.id === targetId);
    if (target) {
      internal.state.players = internal.state.players.filter((p) => p.id !== targetId);
      internal.socketMap.delete(targetId);
      addLog(internal.state, `${target.name} đã bị mời khỏi phòng.`, 'info');
      this.onRoomUpdated(internal.state);
      return;
    }
    const spec = internal.state.spectators.find((s) => s.id === targetId);
    if (spec) {
      internal.state.spectators = internal.state.spectators.filter((s) => s.id !== targetId);
      internal.socketMap.delete(targetId);
      addLog(internal.state, `${spec.name} đã bị mời khỏi phòng xem.`, 'info');
      this.onRoomUpdated(internal.state);
    }
  }

  convertDisconnectedToBot(roomCode: string, requesterId: string, targetId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    if (internal.state.hostId !== requesterId) return;
    const target = internal.state.players.find((p) => p.id === targetId);
    if (!target || target.isBot || target.connected) return;
    target.isBot = true;
    target.connected = true;
    target.name = `${target.name} (Bot)`;
    addLog(internal.state, `Chủ phòng đã giao quyền cho Bot thay ${target.name}.`, 'info');
    this.emitAndScheduleBot(internal);
  }

  startGame(roomCode: string, requesterId: string): string | null {
    const internal = this.rooms.get(roomCode);
    if (!internal) return 'Không tìm thấy phòng.';
    if (internal.state.hostId !== requesterId) return 'Chỉ chủ phòng mới bắt đầu được.';
    if (internal.state.players.length < 2) return 'Cần ít nhất 2 người chơi (có thể thêm Bot).';
    if (internal.state.gameMode === 'team_2v2') {
      const t1 = internal.state.players.filter((p) => p.team === 1).length;
      const t2 = internal.state.players.filter((p) => p.team === 2).length;
      if (t1 === 0 || t2 === 0) {
        return 'Chế độ Đấu Cặp cần mỗi đội (Đội A & Đội B) có ít nhất 1 người chơi.';
      }
    }

    internal.state.status = 'playing';
    internal.state.currentTurnIndex = 0;
    internal.state.phase = 'waiting_roll';
    internal.state.extraRoll = false;
    internal.state.freeParkingPot = 0;
    internal.state.festivalTileId = null;
    internal.state.turnDeadline = null;
    internal.state.lastDice = null;
    internal.state.lastCard = null;
    internal.state.lastRent = null;
    internal.state.pendingTileId = null;
    internal.state.winnerId = null;
    internal.state.winningTeam = null;
    internal.state.winReason = null;
    internal.state.properties = createInitialProperties();
    internal.chanceDeck = shuffle(CHANCE_CARDS);
    internal.communityDeck = shuffle(COMMUNITY_CARDS);
    internal.lastTurnKey = '';

    for (const p of internal.state.players) {
      p.money = internal.state.startingMoney;
      p.position = 0;
      p.inJail = false;
      p.jailTurns = 0;
      p.jailFreeCards = 0;
      p.bankrupt = false;
      p.doublesCount = 0;
      p.lapsCompleted = 0;
    }

    addLog(
      internal.state,
      `Ván đấu bắt đầu! Lượt đầu tiên của ${internal.state.players[0].name}. (Vòng 1 chưa được mua đất!)`,
      'win'
    );
    this.emitAndScheduleBot(internal);
    return null;
  }

  restartToLobby(roomCode: string, requesterId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.hostId !== requesterId) return;
    this.clearTimers(internal);
    internal.state.status = 'lobby';
    internal.state.phase = 'waiting_roll';
    internal.state.winnerId = null;
    internal.state.winningTeam = null;
    internal.state.winReason = null;
    internal.state.lastDice = null;
    internal.state.lastCard = null;
    internal.state.lastRent = null;
    internal.state.pendingTileId = null;
    internal.state.freeParkingPot = 0;
    internal.state.festivalTileId = null;
    internal.state.turnDeadline = null;
    internal.state.properties = createInitialProperties();
    internal.lastTurnKey = '';
    for (const p of internal.state.players) {
      p.money = internal.state.startingMoney;
      p.position = 0;
      p.inJail = false;
      p.jailTurns = 0;
      p.jailFreeCards = 0;
      p.bankrupt = false;
      p.doublesCount = 0;
      p.lapsCompleted = 0;
    }
    addLog(internal.state, 'Phòng đã quay về sảnh chờ để chơi ván mới!', 'info');
    this.onRoomUpdated(internal.state);
  }

  private getCurrentPlayer(room: RoomState): Player | undefined {
    return room.players[room.currentTurnIndex];
  }

  rollDice(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'waiting_roll') return;

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = room.diceCount === 2 ? Math.floor(Math.random() * 6) + 1 : 0;
    const isDouble = room.diceCount === 2 && d1 === d2;
    const sum = d1 + d2;
    const fromPos = player.position;

    if (player.inJail) {
      const freedByRoll = room.diceCount === 2 ? isDouble : d1 === 6;
      if (freedByRoll) {
        player.inJail = false;
        player.jailTurns = 0;
        player.doublesCount = 0;
        const toPos = (fromPos + sum) % 40;
        const passedGo = fromPos + sum >= 40;
        if (passedGo) {
          player.money += GO_SALARY;
          player.lapsCompleted += 1;
        }
        player.position = toPos;
        internal.rollSeq += 1;
        room.lastDice = {
          d1,
          d2,
          isDouble,
          rollSeq: internal.rollSeq,
          playerId: player.id,
          fromPos,
          toPos,
          passedGo,
        };
        room.extraRoll = false;
        addLog(
          room,
          room.diceCount === 2
            ? `${player.name} tung đôi (${d1}-${d2}) thoát khỏi Nhà Tù và tiến tới ${BOARD_TILES[toPos].name}!`
            : `${player.name} tung được 6 thoát khỏi Nhà Tù và tiến tới ${BOARD_TILES[toPos].name}!`,
          'money'
        );
        this.resolveLanding(internal, player, sum);
      } else {
        player.jailTurns += 1;
        internal.rollSeq += 1;
        if (player.jailTurns >= 3) {
          player.inJail = false;
          player.jailTurns = 0;
          player.money -= JAIL_BAIL;
          room.freeParkingPot += JAIL_BAIL;
          const toPos = (fromPos + sum) % 40;
          const passedGo = fromPos + sum >= 40;
          if (passedGo) {
            player.money += GO_SALARY;
            player.lapsCompleted += 1;
          }
          player.position = toPos;
          room.lastDice = {
            d1,
            d2,
            isDouble: false,
            rollSeq: internal.rollSeq,
            playerId: player.id,
            fromPos,
            toPos,
            passedGo,
          };
          room.extraRoll = false;
          addLog(
            room,
            `${player.name} hết 3 lượt tù, đóng ${JAIL_BAIL}M bảo lãnh và đi tới ${BOARD_TILES[toPos].name}.`,
            'danger'
          );
          if (player.money < 0) {
            room.phase = 'awaiting_debt';
          } else {
            this.resolveLanding(internal, player, sum);
          }
        } else {
          room.lastDice = {
            d1,
            d2,
            isDouble: false,
            rollSeq: internal.rollSeq,
            playerId: player.id,
            fromPos,
            toPos: fromPos,
            passedGo: false,
          };
          room.extraRoll = false;
          room.phase = 'ready_end_turn';
          addLog(
            room,
            room.diceCount === 2
              ? `${player.name} tung ${d1} + ${d2} (không đôi), tiếp tục ngồi tù (${player.jailTurns}/3).`
              : `${player.name} tung ${d1} (cần 6 để ra tù), tiếp tục ngồi tù (${player.jailTurns}/3).`,
            'info'
          );
        }
      }
      this.emitAndScheduleBot(internal);
      return;
    }

    // Normal roll
    if (isDouble) {
      player.doublesCount += 1;
      if (player.doublesCount >= 3) {
        internal.rollSeq += 1;
        room.lastDice = {
          d1,
          d2,
          isDouble: true,
          rollSeq: internal.rollSeq,
          playerId: player.id,
          fromPos,
          toPos: JAIL_TILE_ID,
          passedGo: false,
        };
        this.sendToJail(room, player);
        addLog(
          room,
          `${player.name} tung đôi (${d1}-${d2}) 3 lần liên tiếp! Lên phường ngồi tù!`,
          'danger'
        );
        this.emitAndScheduleBot(internal);
        return;
      }
    } else {
      player.doublesCount = 0;
    }

    const toPos = (fromPos + sum) % 40;
    const passedGo = fromPos + sum >= 40;
    if (passedGo) {
      player.money += GO_SALARY;
      player.lapsCompleted += 1;
      addLog(room, `${player.name} đi qua Khởi Hành, nhận +${GO_SALARY}M!`, 'money');
    }
    player.position = toPos;
    internal.rollSeq += 1;
    room.lastDice = {
      d1,
      d2,
      isDouble,
      rollSeq: internal.rollSeq,
      playerId: player.id,
      fromPos,
      toPos,
      passedGo,
    };
    room.extraRoll = isDouble;

    addLog(
      room,
      room.diceCount === 2
        ? `${player.name} tung được ${d1} + ${d2} = ${sum}${isDouble ? ' (ĐÔI!)' : ''}, tới ${BOARD_TILES[toPos].name}.`
        : `${player.name} tung được ${d1} bước, tới ${BOARD_TILES[toPos].name}.`,
      'info'
    );

    this.resolveLanding(internal, player, sum);
    this.emitAndScheduleBot(internal);
  }

  payJailBail(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'waiting_roll' || !player.inJail) return;
    if (player.money < JAIL_BAIL) return;

    player.money -= JAIL_BAIL;
    room.freeParkingPot += JAIL_BAIL;
    player.inJail = false;
    player.jailTurns = 0;
    addLog(room, `${player.name} đóng ${JAIL_BAIL}M tại ngoại và chuẩn bị tung xúc xắc!`, 'money');
    this.emitAndScheduleBot(internal);
  }

  useJailFreeCard(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'waiting_roll' || !player.inJail) return;
    if (player.jailFreeCards <= 0) return;

    player.jailFreeCards -= 1;
    player.inJail = false;
    player.jailTurns = 0;
    addLog(room, `${player.name} dùng Thẻ Ra Tù Miễn Phí!`, 'card');
    this.emitAndScheduleBot(internal);
  }

  private sendToJail(room: RoomState, player: Player) {
    player.position = JAIL_TILE_ID;
    player.inJail = true;
    player.jailTurns = 0;
    player.doublesCount = 0;
    room.extraRoll = false;
    room.phase = 'ready_end_turn';
  }

  private setPostLandingPhase(room: RoomState, player: Player) {
    if (player.money < 0) {
      room.phase = 'awaiting_debt';
    } else {
      room.phase = 'ready_end_turn';
    }
  }

  private maybeTriggerFestival(room: RoomState, player: Player) {
    const ownedProps = BOARD_TILES.filter(
      (t) =>
        t.type === 'property' &&
        room.properties[t.id]?.ownerId === player.id &&
        !room.properties[t.id]?.mortgaged
    );
    if (ownedProps.length === 0) return;
    const best = ownedProps.reduce((a, b) => ((b.price ?? 0) > (a.price ?? 0) ? b : a));
    room.festivalTileId = best.id;
    addLog(
      room,
      `🎉 Lễ Hội bùng nổ tại ${best.name}! Tiền thuê ô này được nhân đôi (x2)!`,
      'card'
    );
  }

  private checkInstantWin(internal: InternalRoom, player: Player): boolean {
    const room = internal.state;
    if (room.gameMode === 'team_2v2') {
      const teamLabel = player.team === 1 ? 'Đội A' : 'Đội B';
      if (countTeamMonopolies(player.team, room.players, room.properties) >= 3) {
        room.status = 'finished';
        room.phase = 'game_over';
        room.winnerId = player.id;
        room.winningTeam = player.team;
        room.winReason = 'team_monopoly_3';
        room.turnDeadline = null;
        addLog(
          room,
          `🏆 ${teamLabel} đã hợp sức gom đủ 3 CỤM MÀU ĐỘC QUYỀN và chiến thắng!`,
          'win'
        );
        return true;
      }
      if (countTeamStations(player.team, room.players, room.properties) >= 4) {
        room.status = 'finished';
        room.phase = 'game_over';
        room.winnerId = player.id;
        room.winningTeam = player.team;
        room.winReason = 'team_stations';
        room.turnDeadline = null;
        addLog(
          room,
          `🏆 ${teamLabel} đã chiếm đủ cả 4 BẾN / SÂN BAY và chiến thắng!`,
          'win'
        );
        return true;
      }
      return false;
    }

    if (countCompletedMonopolies(player.id, room.properties) >= 3) {
      room.status = 'finished';
      room.phase = 'game_over';
      room.winnerId = player.id;
      room.winReason = 'monopoly_3';
      room.turnDeadline = null;
      addLog(
        room,
        `🏆 ${player.name} đã gom đủ 3 CỤM MÀU ĐỘC QUYỀN và thắng ngay lập tức!`,
        'win'
      );
      return true;
    }
    if (countOwnedStations(player.id, room.properties) >= 4) {
      room.status = 'finished';
      room.phase = 'game_over';
      room.winnerId = player.id;
      room.winReason = 'all_stations';
      room.turnDeadline = null;
      addLog(
        room,
        `🏆 ${player.name} đã thâu tóm cả 4 BẾN / SÂN BAY và thắng ngay lập tức!`,
        'win'
      );
      return true;
    }
    return false;
  }

  private resolveLanding(internal: InternalRoom, player: Player, diceSum: number, depth = 0) {
    const room = internal.state;
    const tile = BOARD_TILES[player.position];

    if (tile.type === 'go') {
      this.maybeTriggerFestival(room, player);
      this.setPostLandingPhase(room, player);
      return;
    }

    if (tile.type === 'jail') {
      this.setPostLandingPhase(room, player);
      return;
    }

    if (tile.type === 'travel') {
      if (room.freeParkingPot > 0) {
        const bonus = room.freeParkingPot;
        player.money += bonus;
        room.freeParkingPot = 0;
        addLog(room, `${player.name} ghé Chuyến Bay, húp trọn Quỹ Trà Đá +${bonus}M!`, 'money');
      } else {
        addLog(room, `✈️ ${player.name} tới Chuyến Bay — chọn ô bất kỳ để bay tới!`, 'card');
      }
      if (player.money < 0) {
        room.phase = 'awaiting_debt';
      } else if (depth < 2) {
        room.phase = 'awaiting_travel';
      } else {
        room.phase = 'ready_end_turn';
      }
      return;
    }

    if (tile.type === 'tax') {
      const amount = tile.taxAmount ?? 100;
      player.money -= amount;
      room.freeParkingPot += amount;
      addLog(room, `${player.name} đóng ${tile.name} ${amount}M vào Quỹ Trà Đá.`, 'danger');
      this.setPostLandingPhase(room, player);
      return;
    }

    if (tile.type === 'go_to_jail') {
      this.sendToJail(room, player);
      addLog(room, `🏝️ ${player.name} bị đày thẳng ra Đảo Hoang!`, 'danger');
      return;
    }

    if (tile.type === 'chance' || tile.type === 'community') {
      if (depth > 2) {
        this.setPostLandingPhase(room, player);
        return;
      }
      const deck = tile.type === 'chance' ? internal.chanceDeck : internal.communityDeck;
      const card = deck.shift()!;
      deck.push(card);

      internal.cardSeq += 1;
      room.lastCard = {
        seq: internal.cardSeq,
        deck: card.deck,
        title: card.title,
        description: card.description,
        playerId: player.id,
        playerName: player.name,
      };
      addLog(
        room,
        `${player.name} rút ${card.deck === 'chance' ? 'Cơ Hội' : 'Khí Vận'}: "${card.title}"`,
        'card'
      );

      this.applyCard(internal, player, card, diceSum, depth + 1);
      return;
    }

    // Buyable tile: property / station / utility
    const prop = room.properties[tile.id];
    if (!prop) {
      this.setPostLandingPhase(room, player);
      return;
    }

    if (prop.ownerId === null) {
      if (player.lapsCompleted < 1) {
        addLog(
          room,
          `${player.name} đang ở vòng 1 nên chưa được mua ${tile.name} (qua Khởi Hành 1 lần mới mở khóa).`,
          'info'
        );
        this.setPostLandingPhase(room, player);
        return;
      }
      const price = tile.price ?? 0;
      if (player.money >= price) {
        room.pendingTileId = tile.id;
        room.phase = 'awaiting_buy';
      } else {
        addLog(room, `${player.name} không đủ ${price}M để mua ${tile.name}.`, 'info');
        this.setPostLandingPhase(room, player);
      }
      return;
    }

    if (prop.ownerId === player.id) {
      if (tile.type === 'property' && !prop.mortgaged && prop.houses < 5) {
        const upgradeCheck = canBuildHouse(
          player.id,
          player.money,
          player.lapsCompleted,
          tile.id,
          room.properties,
          player.position
        );
        if (upgradeCheck.ok) {
          room.pendingTileId = tile.id;
          room.phase = 'awaiting_upgrade';
          return;
        }
        if (upgradeCheck.reason) {
          addLog(room, `${player.name} ghé thăm ${tile.name}: ${upgradeCheck.reason}`, 'info');
        }
      }
      this.setPostLandingPhase(room, player);
      return;
    }

    if (prop.mortgaged) {
      addLog(room, `${tile.name} đang thế chấp nên miễn phí qua đường.`, 'info');
      this.setPostLandingPhase(room, player);
      return;
    }

    const owner = room.players.find((p) => p.id === prop.ownerId);
    if (!owner || owner.bankrupt) {
      this.setPostLandingPhase(room, player);
      return;
    }

    if (room.gameMode === 'team_2v2' && owner.team === player.team) {
      addLog(
        room,
        `🤝 ${player.name} ghé thăm đất đồng đội ${owner.name} (${tile.name}) — miễn phí tiền thuê!`,
        'info'
      );
      this.setPostLandingPhase(room, player);
      return;
    }

    const rent = calculateRent(tile, prop, room.properties, diceSum, room.festivalTileId);
    player.money -= rent;
    owner.money += rent;
    internal.rentSeq += 1;
    room.lastRent = {
      seq: internal.rentSeq,
      tileId: tile.id,
      payerId: player.id,
      payerName: player.name,
      ownerId: owner.id,
      ownerName: owner.name,
      amount: rent,
      isFestival: room.festivalTileId === tile.id,
    };
    addLog(
      room,
      `${player.name} trả ${rent}M tiền thuê ${tile.name} cho ${owner.name}${
        room.festivalTileId === tile.id ? ' (Lễ hội x2!)' : ''
      }!`,
      'danger'
    );

    // Business Tour Buyout opportunity
    if (
      player.money >= 0 &&
      player.lapsCompleted >= 1 &&
      tile.type === 'property' &&
      prop.houses < 5
    ) {
      const buyoutCost = getBuyoutCost(tile, prop);
      if (player.money >= buyoutCost) {
        room.pendingTileId = tile.id;
        room.phase = 'awaiting_buyout';
        return;
      }
    }

    this.setPostLandingPhase(room, player);
  }

  private applyCard(
    internal: InternalRoom,
    player: Player,
    card: GameCard,
    diceSum: number,
    depth: number
  ) {
    const room = internal.state;
    switch (card.effect) {
      case 'gain': {
        const amt = card.amount ?? 0;
        player.money += amt;
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'pay': {
        const amt = card.amount ?? 0;
        player.money -= amt;
        room.freeParkingPot += amt;
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'pay_each': {
        const amt = card.amount ?? 0;
        const others = room.players.filter((p) => p.id !== player.id && !p.bankrupt);
        for (const o of others) {
          o.money += amt;
          player.money -= amt;
        }
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'collect_each': {
        const amt = card.amount ?? 0;
        const others = room.players.filter((p) => p.id !== player.id && !p.bankrupt);
        for (const o of others) {
          const paid = Math.min(Math.max(0, o.money), amt);
          o.money -= paid;
          player.money += paid;
        }
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'jail_free': {
        player.jailFreeCards += 1;
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'go_to_jail': {
        this.sendToJail(room, player);
        break;
      }
      case 'repairs': {
        let houses = 0;
        let hotels = 0;
        for (const prop of Object.values(room.properties)) {
          if (prop.ownerId === player.id) {
            if (prop.houses === 5) hotels += 1;
            else houses += prop.houses;
          }
        }
        const total =
          houses * (card.houseRepair ?? 25) + hotels * (card.hotelRepair ?? 100);
        player.money -= total;
        room.freeParkingPot += total;
        if (total > 0) {
          addLog(room, `${player.name} đóng ${total}M phí sửa chữa vào Quỹ Trà Đá.`, 'danger');
        }
        this.setPostLandingPhase(room, player);
        break;
      }
      case 'move_to': {
        const target = card.targetTile ?? 0;
        if (target <= player.position && target !== JAIL_TILE_ID) {
          player.money += GO_SALARY;
          player.lapsCompleted += 1;
          addLog(room, `${player.name} qua Khởi Hành nhận +${GO_SALARY}M!`, 'money');
        }
        player.position = target;
        this.resolveLanding(internal, player, diceSum, depth);
        break;
      }
      case 'move_rel': {
        const delta = card.amount ?? 0;
        player.position = (player.position + delta + 40) % 40;
        this.resolveLanding(internal, player, diceSum, depth);
        break;
      }
    }
  }

  buyProperty(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_buy') return;
    if (room.pendingTileId === null) return;

    const tile = BOARD_TILES[room.pendingTileId];
    const prop = room.properties[room.pendingTileId];
    const price = tile?.price ?? 0;
    if (!tile || !prop || prop.ownerId !== null || player.money < price) return;

    player.money -= price;
    prop.ownerId = player.id;
    prop.lastBuiltLap = undefined;
    room.pendingTileId = null;
    addLog(room, `${player.name} đã mua ${tile.name} với giá ${price}M!`, 'money');

    if (!this.checkInstantWin(internal, player)) {
      this.setPostLandingPhase(room, player);
    }
    this.emitAndScheduleBot(internal);
  }

  passProperty(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_buy') return;
    if (room.pendingTileId !== null) {
      const tile = BOARD_TILES[room.pendingTileId];
      addLog(room, `${player.name} bỏ qua không mua ${tile?.name ?? ''}.`, 'info');
    }
    room.pendingTileId = null;
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  upgradeProperty(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_upgrade') return;
    if (room.pendingTileId === null) return;

    const tileId = room.pendingTileId;
    const check = canBuildHouse(
      player.id,
      player.money,
      player.lapsCompleted,
      tileId,
      room.properties,
      player.position
    );
    if (!check.ok) {
      room.pendingTileId = null;
      this.setPostLandingPhase(room, player);
      this.emitAndScheduleBot(internal);
      return;
    }

    const tile = BOARD_TILES[tileId];
    const prop = room.properties[tileId];
    player.money -= tile.houseCost!;
    prop.houses += 1;
    prop.lastBuiltLap = player.lapsCompleted;
    room.pendingTileId = null;
    const label = prop.houses === 5 ? 'Khách sạn' : `Nhà cấp ${prop.houses}`;
    addLog(room, `🏠 ${player.name} xây ${label} tại ${tile.name} (-${tile.houseCost}M)!`, 'money');
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  passUpgrade(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_upgrade') return;
    if (room.pendingTileId !== null) {
      const tile = BOARD_TILES[room.pendingTileId];
      addLog(room, `${player.name} giữ nguyên ${tile?.name ?? ''}, chưa nâng cấp.`, 'info');
    }
    room.pendingTileId = null;
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  buyoutProperty(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_buyout') return;
    if (room.pendingTileId === null) return;

    const tile = BOARD_TILES[room.pendingTileId];
    const prop = room.properties[room.pendingTileId];
    if (!tile || !prop || !prop.ownerId || prop.ownerId === player.id || prop.houses >= 5) return;

    const owner = room.players.find((p) => p.id === prop.ownerId);
    const cost = getBuyoutCost(tile, prop);
    if (!owner || player.money < cost) return;

    player.money -= cost;
    owner.money += cost;
    prop.ownerId = player.id;
    prop.lastBuiltLap = undefined;
    room.pendingTileId = null;
    addLog(
      room,
      `🤝 ${player.name} đã MUA LẠI ${tile.name} từ ${owner.name} với giá ${cost}M!`,
      'money'
    );

    if (!this.checkInstantWin(internal, player)) {
      this.setPostLandingPhase(room, player);
    }
    this.emitAndScheduleBot(internal);
  }

  passBuyout(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_buyout') return;
    room.pendingTileId = null;
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  travelToTile(roomCode: string, playerId: string, targetTileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_travel') return;
    if (!Number.isInteger(targetTileId) || targetTileId < 0 || targetTileId > 39 || targetTileId === 20) {
      return;
    }

    if (targetTileId < player.position && targetTileId !== JAIL_TILE_ID) {
      player.money += GO_SALARY;
      player.lapsCompleted += 1;
      addLog(room, `${player.name} bay qua Khởi Hành, nhận +${GO_SALARY}M!`, 'money');
    }
    player.position = targetTileId;
    addLog(room, `✈️ ${player.name} bay thẳng tới ${BOARD_TILES[targetTileId].name}!`, 'card');
    this.resolveLanding(internal, player, 7, 2);
    this.emitAndScheduleBot(internal);
  }

  passTravel(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_travel') return;
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  chooseFestivalTile(roomCode: string, playerId: string, tileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_festival') return;

    const tile = BOARD_TILES[tileId];
    const prop = room.properties[tileId];
    if (!tile || !prop || prop.ownerId !== player.id || prop.mortgaged) return;

    room.festivalTileId = tile.id;
    addLog(
      room,
      `🏆 ${player.name} tổ chức Đấu Trường Lễ Hội tại ${tile.name}! Tiền thuê x2!`,
      'card'
    );
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  passFestival(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'awaiting_festival') return;
    this.setPostLandingPhase(room, player);
    this.emitAndScheduleBot(internal);
  }

  buildHouse(roomCode: string, playerId: string, tileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId) return;
    if (room.phase === 'awaiting_upgrade' && room.pendingTileId === tileId) {
      this.upgradeProperty(roomCode, playerId);
    }
  }

  sellHouse(roomCode: string, playerId: string, tileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId) return;
    if (
      room.phase !== 'waiting_roll' &&
      room.phase !== 'ready_end_turn' &&
      room.phase !== 'awaiting_debt'
    ) {
      return;
    }

    const check = canSellHouse(player.id, tileId, room.properties);
    if (!check.ok) return;

    const tile = BOARD_TILES[tileId];
    const prop = room.properties[tileId];
    const refund = Math.floor(tile.houseCost! / 2);
    player.money += refund;
    prop.houses -= 1;
    addLog(room, `${player.name} bán 1 nhà tại ${tile.name} (+${refund}M).`, 'money');

    if (room.phase === 'awaiting_debt' && player.money >= 0) {
      room.phase = 'ready_end_turn';
      addLog(room, `${player.name} đã xoay đủ tiền trả nợ!`, 'money');
    }
    this.emitAndScheduleBot(internal);
  }

  mortgageProperty(roomCode: string, playerId: string, tileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId) return;
    if (
      room.phase !== 'waiting_roll' &&
      room.phase !== 'ready_end_turn' &&
      room.phase !== 'awaiting_debt'
    ) {
      return;
    }

    const check = canMortgage(player.id, tileId, room.properties);
    if (!check.ok) return;

    const tile = BOARD_TILES[tileId];
    const prop = room.properties[tileId];
    const val = getMortgageValue(tile.price!);
    player.money += val;
    prop.mortgaged = true;
    addLog(room, `${player.name} thế chấp ${tile.name} nhận +${val}M.`, 'info');

    if (room.phase === 'awaiting_debt' && player.money >= 0) {
      room.phase = 'ready_end_turn';
      addLog(room, `${player.name} đã gỡ nợ thành công!`, 'money');
    }
    this.emitAndScheduleBot(internal);
  }

  unmortgageProperty(roomCode: string, playerId: string, tileId: number) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId) return;
    if (room.phase !== 'waiting_roll' && room.phase !== 'ready_end_turn') return;

    const check = canUnmortgage(player.id, player.money, tileId, room.properties);
    if (!check.ok) return;

    const tile = BOARD_TILES[tileId];
    const prop = room.properties[tileId];
    const cost = getUnmortgageCost(tile.price!);
    player.money -= cost;
    prop.mortgaged = false;
    addLog(room, `${player.name} chuộc lại ${tile.name} (-${cost}M).`, 'money');
    this.emitAndScheduleBot(internal);
  }

  declareBankruptcy(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId) return;
    if (room.phase !== 'awaiting_debt') return;

    player.bankrupt = true;
    room.extraRoll = false;
    for (const [idStr, prop] of Object.entries(room.properties)) {
      if (prop.ownerId === player.id) {
        prop.ownerId = null;
        prop.houses = 0;
        prop.mortgaged = false;
        prop.lastBuiltLap = undefined;
        if (room.festivalTileId === Number(idStr)) {
          room.festivalTileId = null;
        }
      }
    }
    addLog(room, `${player.name} chính thức PHÁ SẢN! Toàn bộ đất bị thu hồi.`, 'danger');

    const activePlayers = room.players.filter((p) => !p.bankrupt);
    if (room.gameMode === 'team_2v2') {
      const activeTeam1 = activePlayers.filter((p) => p.team === 1);
      const activeTeam2 = activePlayers.filter((p) => p.team === 2);
      if (activeTeam1.length === 0 || activeTeam2.length === 0) {
        const winTeam: 1 | 2 = activeTeam1.length > 0 ? 1 : 2;
        const rep = (winTeam === 1 ? activeTeam1 : activeTeam2)[0];
        room.status = 'finished';
        room.phase = 'game_over';
        room.winnerId = rep?.id ?? null;
        room.winningTeam = winTeam;
        room.winReason = 'team_eliminated';
        room.turnDeadline = null;
        addLog(
          room,
          `🎉 ${winTeam === 1 ? 'ĐỘI A' : 'ĐỘI B'} CHIẾN THẮNG! Đội đối thủ đã phá sản toàn bộ!`,
          'win'
        );
        this.emitAndScheduleBot(internal);
        return;
      }
    } else if (activePlayers.length <= 1) {
      const winner = activePlayers[0];
      room.status = 'finished';
      room.phase = 'game_over';
      room.winnerId = winner?.id ?? null;
      room.winReason = 'last_standing';
      room.turnDeadline = null;
      if (winner) {
        addLog(room, `🎉 CHÚC MỪNG ${winner.name} TRỞ THÀNH ĐẠI TỶ PHÚ VIỆT NAM!`, 'win');
      }
      this.emitAndScheduleBot(internal);
      return;
    }

    this.advanceToNextPlayer(room);
    this.emitAndScheduleBot(internal);
  }

  endTurn(roomCode: string, playerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const player = this.getCurrentPlayer(room);
    if (!player || player.id !== playerId || room.phase !== 'ready_end_turn') return;

    if (room.extraRoll && !player.inJail && !player.bankrupt) {
      room.extraRoll = false;
      room.phase = 'waiting_roll';
      addLog(room, `${player.name} được tung thêm lượt nhờ tung ĐÔI!`, 'info');
      this.emitAndScheduleBot(internal);
      return;
    }

    this.advanceToNextPlayer(room);
    this.emitAndScheduleBot(internal);
  }

  private advanceToNextPlayer(room: RoomState) {
    const total = room.players.length;
    for (let step = 1; step <= total; step++) {
      const idx = (room.currentTurnIndex + step) % total;
      if (!room.players[idx].bankrupt) {
        room.currentTurnIndex = idx;
        room.players[idx].doublesCount = 0;
        room.extraRoll = false;
        room.phase = 'waiting_roll';
        room.pendingTileId = null;
        return;
      }
    }
  }

  private clearTimers(internal: InternalRoom) {
    if (internal.botTimer) {
      clearTimeout(internal.botTimer);
      internal.botTimer = null;
    }
    if (internal.turnTimeoutTimer) {
      clearTimeout(internal.turnTimeoutTimer);
      internal.turnTimeoutTimer = null;
    }
  }

  private emitAndScheduleBot(internal: InternalRoom) {
    const room = internal.state;
    const turnKey = `${room.status}:${room.currentTurnIndex}:${room.phase}:${room.pendingTileId ?? ''}`;
    const phaseChanged = turnKey !== internal.lastTurnKey;
    internal.lastTurnKey = turnKey;

    if (internal.botTimer) {
      clearTimeout(internal.botTimer);
      internal.botTimer = null;
    }

    const current = this.getCurrentPlayer(room);

    if (room.status === 'playing' && room.phase !== 'game_over' && current) {
      if (current.isBot) {
        if (internal.turnTimeoutTimer) {
          clearTimeout(internal.turnTimeoutTimer);
          internal.turnTimeoutTimer = null;
        }
        room.turnDeadline = null;
        const delay = room.phase === 'waiting_roll' ? 1050 : 800;
        internal.botTimer = setTimeout(() => {
          this.runBotStep(room.roomCode);
        }, delay);
      } else if (room.turnTimerEnabled) {
        if (phaseChanged || !room.turnDeadline) {
          if (internal.turnTimeoutTimer) {
            clearTimeout(internal.turnTimeoutTimer);
          }
          room.turnDeadline = Date.now() + TURN_DURATION_MS;
          internal.turnTimeoutTimer = setTimeout(() => {
            this.handleHumanTimeout(room.roomCode, current.id);
          }, TURN_DURATION_MS);
        }
      } else {
        if (internal.turnTimeoutTimer) {
          clearTimeout(internal.turnTimeoutTimer);
          internal.turnTimeoutTimer = null;
        }
        room.turnDeadline = null;
      }
    } else {
      this.clearTimers(internal);
      room.turnDeadline = null;
    }

    this.onRoomUpdated(room);
  }

  private handleHumanTimeout(roomCode: string, expectedPlayerId: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const current = this.getCurrentPlayer(room);
    if (!current || current.id !== expectedPlayerId || current.isBot) return;

    addLog(room, `⏱️ Hết giờ! Hệ thống tự động xử lý lượt cho ${current.name}.`, 'info');
    if (room.phase === 'waiting_roll') {
      this.rollDice(roomCode, current.id);
    } else if (room.phase === 'awaiting_buy') {
      this.passProperty(roomCode, current.id);
    } else if (room.phase === 'awaiting_upgrade') {
      this.passUpgrade(roomCode, current.id);
    } else if (room.phase === 'awaiting_buyout') {
      this.passBuyout(roomCode, current.id);
    } else if (room.phase === 'awaiting_travel') {
      this.passTravel(roomCode, current.id);
    } else if (room.phase === 'awaiting_festival') {
      this.passFestival(roomCode, current.id);
    } else if (room.phase === 'awaiting_debt') {
      this.resolveDebtAutomatically(roomCode, current);
    } else if (room.phase === 'ready_end_turn') {
      this.endTurn(roomCode, current.id);
    }
  }

  private resolveDebtAutomatically(roomCode: string, player: Player) {
    const internal = this.rooms.get(roomCode);
    if (!internal) return;
    const room = internal.state;
    while (player.money < 0) {
      let acted = false;
      for (const tile of BOARD_TILES) {
        if (canSellHouse(player.id, tile.id, room.properties).ok) {
          this.sellHouse(roomCode, player.id, tile.id);
          acted = true;
          break;
        }
      }
      if (acted) continue;
      for (const tile of BOARD_TILES) {
        if (canMortgage(player.id, tile.id, room.properties).ok) {
          this.mortgageProperty(roomCode, player.id, tile.id);
          acted = true;
          break;
        }
      }
      if (!acted) {
        this.declareBankruptcy(roomCode, player.id);
        return;
      }
    }
  }

  private runBotStep(roomCode: string) {
    const internal = this.rooms.get(roomCode);
    if (!internal || internal.state.status !== 'playing') return;
    const room = internal.state;
    const bot = this.getCurrentPlayer(room);
    if (!bot || !bot.isBot) return;

    if (room.phase === 'waiting_roll') {
      if (bot.inJail) {
        if (bot.jailFreeCards > 0) {
          this.useJailFreeCard(roomCode, bot.id);
          return;
        }
        if (bot.money >= 250) {
          this.payJailBail(roomCode, bot.id);
          return;
        }
      }
      this.rollDice(roomCode, bot.id);
      return;
    }

    if (room.phase === 'awaiting_buy' && room.pendingTileId !== null) {
      const tile = BOARD_TILES[room.pendingTileId];
      const price = tile?.price ?? 0;
      const reserve =
        tile?.colorGroup && ownsFullColorGroup(bot.id, tile.colorGroup, room.properties) ? 0 : 80;
      if (bot.money >= price + reserve || bot.money >= price * 1.15) {
        this.buyProperty(roomCode, bot.id);
      } else {
        this.passProperty(roomCode, bot.id);
      }
      return;
    }

    if (room.phase === 'awaiting_buyout' && room.pendingTileId !== null) {
      const tile = BOARD_TILES[room.pendingTileId];
      const prop = room.properties[room.pendingTileId];
      const cost = getBuyoutCost(tile, prop);
      if (bot.money >= cost + 180) {
        this.buyoutProperty(roomCode, bot.id);
      } else {
        this.passBuyout(roomCode, bot.id);
      }
      return;
    }

    if (room.phase === 'awaiting_upgrade' && room.pendingTileId !== null) {
      const tile = BOARD_TILES[room.pendingTileId];
      const cost = tile?.houseCost ?? 0;
      if (cost > 0 && bot.money >= cost + 120) {
        this.upgradeProperty(roomCode, bot.id);
      } else {
        this.passUpgrade(roomCode, bot.id);
      }
      return;
    }

    if (room.phase === 'awaiting_travel') {
      // Bot prefers unowned high-value property if round >= 2, otherwise Khởi Hành (0)
      if (bot.lapsCompleted >= 1 && bot.money >= 250) {
        const unowned = BOARD_TILES.filter(
          (t) =>
            (t.type === 'property' || t.type === 'station') &&
            room.properties[t.id]?.ownerId === null &&
            (t.price ?? 0) <= bot.money - 50
        );
        if (unowned.length > 0) {
          const target = unowned[Math.floor(Math.random() * unowned.length)];
          this.travelToTile(roomCode, bot.id, target.id);
          return;
        }
      }
      this.travelToTile(roomCode, bot.id, 0);
      return;
    }

    if (room.phase === 'awaiting_festival') {
      const owned = BOARD_TILES.filter(
        (t) =>
          (t.type === 'property' || t.type === 'station' || t.type === 'utility') &&
          room.properties[t.id]?.ownerId === bot.id &&
          !room.properties[t.id]?.mortgaged
      );
      if (owned.length > 0) {
        const best = owned.reduce((a, b) => ((b.price ?? 0) > (a.price ?? 0) ? b : a));
        this.chooseFestivalTile(roomCode, bot.id, best.id);
      } else {
        this.passFestival(roomCode, bot.id);
      }
      return;
    }

    if (room.phase === 'awaiting_debt') {
      for (const tile of BOARD_TILES) {
        if (canSellHouse(bot.id, tile.id, room.properties).ok) {
          this.sellHouse(roomCode, bot.id, tile.id);
          return;
        }
      }
      for (const tile of BOARD_TILES) {
        if (canMortgage(bot.id, tile.id, room.properties).ok) {
          this.mortgageProperty(roomCode, bot.id, tile.id);
          return;
        }
      }
      this.declareBankruptcy(roomCode, bot.id);
      return;
    }

    if (room.phase === 'ready_end_turn') {
      if (bot.money > 450) {
        for (const tile of BOARD_TILES) {
          if (canUnmortgage(bot.id, bot.money, tile.id, room.properties).ok) {
            this.unmortgageProperty(roomCode, bot.id, tile.id);
            return;
          }
        }
      }
      this.endTurn(roomCode, bot.id);
    }
  }
}
