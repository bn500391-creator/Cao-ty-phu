import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { ReactionEvent, TokenType } from '../../shared/types.js';
import { GameManager } from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const manager = new GameManager((room) => {
  io.to(room.roomCode).emit('room:state', room);
});

io.on('connection', (socket) => {
  let activeRoomCode: string | null = null;
  let activePlayerId: string | null = null;

  socket.on(
    'room:create',
    (
      payload: { playerName: string; sessionId: string },
      ack?: (res: { ok: boolean; roomCode?: string; playerId?: string; error?: string }) => void
    ) => {
      const { room, playerId } = manager.createRoom(
        payload.playerName,
        payload.sessionId,
        socket.id
      );
      activeRoomCode = room.roomCode;
      activePlayerId = playerId;
      socket.join(room.roomCode);
      socket.emit('room:state', room);
      ack?.({ ok: true, roomCode: room.roomCode, playerId });
    }
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; playerName: string; sessionId: string; asSpectator?: boolean },
      ack?: (res: { ok: boolean; roomCode?: string; playerId?: string; error?: string }) => void
    ) => {
      const res = manager.joinRoom(
        payload.roomCode,
        payload.playerName,
        payload.sessionId,
        socket.id,
        Boolean(payload.asSpectator)
      );
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      activeRoomCode = res.room.roomCode;
      activePlayerId = res.playerId;
      socket.join(res.room.roomCode);
      socket.emit('room:state', res.room);
      ack?.({ ok: true, roomCode: res.room.roomCode, playerId: res.playerId });
    }
  );

  socket.on('lobby:switchRole', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.switchRole(activeRoomCode, activePlayerId);
  });

  socket.on('lobby:updateSetup', (payload: { name?: string; color?: string; token?: TokenType }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.updateSetup(activeRoomCode, activePlayerId, payload);
  });

  socket.on('lobby:toggleTimer', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.toggleTurnTimer(activeRoomCode, activePlayerId);
  });

  socket.on(
    'lobby:updateSettings',
    (payload: { gameMode?: 'solo' | 'team_2v2'; startingMoney?: number; diceCount?: 1 | 2 }) => {
      if (!activeRoomCode || !activePlayerId) return;
      manager.updateLobbySettings(activeRoomCode, activePlayerId, payload);
    }
  );

  socket.on('lobby:setTeam', (payload: { targetId: string; team: 1 | 2 }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.setPlayerTeam(activeRoomCode, activePlayerId, payload.targetId, payload.team);
  });

  socket.on('lobby:addBot', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.addBot(activeRoomCode, activePlayerId);
  });

  socket.on('lobby:removePlayer', (payload: { targetId: string }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.removePlayer(activeRoomCode, activePlayerId, payload.targetId);
  });

  socket.on('lobby:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    if (!activeRoomCode || !activePlayerId) return;
    const error = manager.startGame(activeRoomCode, activePlayerId);
    ack?.(error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:restartLobby', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.restartToLobby(activeRoomCode, activePlayerId);
  });

  socket.on('game:convertBot', (payload: { targetId: string }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.convertDisconnectedToBot(activeRoomCode, activePlayerId, payload.targetId);
  });

  socket.on('game:roll', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.rollDice(activeRoomCode, activePlayerId);
  });

  socket.on('game:payBail', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.payJailBail(activeRoomCode, activePlayerId);
  });

  socket.on('game:useJailCard', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.useJailFreeCard(activeRoomCode, activePlayerId);
  });

  socket.on('game:buy', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.buyProperty(activeRoomCode, activePlayerId);
  });

  socket.on('game:pass', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.passProperty(activeRoomCode, activePlayerId);
  });

  socket.on('game:upgrade', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.upgradeProperty(activeRoomCode, activePlayerId);
  });

  socket.on('game:passUpgrade', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.passUpgrade(activeRoomCode, activePlayerId);
  });

  socket.on('game:buyout', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.buyoutProperty(activeRoomCode, activePlayerId);
  });

  socket.on('game:passBuyout', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.passBuyout(activeRoomCode, activePlayerId);
  });

  socket.on('game:travel', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.travelToTile(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:passTravel', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.passTravel(activeRoomCode, activePlayerId);
  });

  socket.on('game:chooseFestival', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.chooseFestivalTile(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:passFestival', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.passFestival(activeRoomCode, activePlayerId);
  });

  socket.on('game:buildHouse', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.buildHouse(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:sellHouse', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.sellHouse(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:mortgage', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.mortgageProperty(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:unmortgage', (payload: { tileId: number }) => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.unmortgageProperty(activeRoomCode, activePlayerId, payload.tileId);
  });

  socket.on('game:bankrupt', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.declareBankruptcy(activeRoomCode, activePlayerId);
  });

  socket.on('game:endTurn', () => {
    if (!activeRoomCode || !activePlayerId) return;
    manager.endTurn(activeRoomCode, activePlayerId);
  });

  socket.on('game:react', (payload: { emoji: string; text?: string }) => {
    if (!activeRoomCode || !activePlayerId) return;
    const room = manager.getRoomState(activeRoomCode);
    const player = room?.players.find((p) => p.id === activePlayerId);
    const spec = !player ? room?.spectators.find((s) => s.id === activePlayerId) : undefined;
    const sender = player ?? spec;
    if (!sender) return;

    const event: ReactionEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: sender.id,
      playerName: spec ? `${sender.name} (Xem)` : sender.name,
      emoji: (payload.emoji || '😂').slice(0, 4),
      text: payload.text?.trim().slice(0, 48),
      timestamp: Date.now(),
    };
    io.to(activeRoomCode).emit('room:reaction', event);
  });

  socket.on('disconnect', () => {
    manager.handleDisconnect(socket.id);
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'Cao Ty Phu Server' });
});

// Serve built client in production / single-port tunnel mode
const candidateClientDist = [
  path.resolve(__dirname, '../../../client/dist'), // when running via tsx in server/src
  path.resolve(__dirname, '../../../../client/dist'), // when running compiled in server/dist/server/src
];
const clientDist = candidateClientDist.find((p) => fs.existsSync(path.join(p, 'index.html')));
if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const PORT = Number(process.env.PORT ?? 3001);
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Cao Ty Phu server listening on http://localhost:${PORT}`);
});
