import {
  Bot,
  Briefcase,
  Check,
  Copy,
  Dices,
  Eye,
  Lock,
  MessageSquare,
  RotateCcw,
  ScrollText,
  Send,
  Trophy,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BOARD_TILES, COLOR_GROUP_HEX, JAIL_BAIL, TOKEN_OPTIONS } from '../../../shared/boardData';
import {
  countCompletedMonopolies,
  countOwnedStations,
  countTeamMonopolies,
  countTeamStations,
  getBuyoutCost,
} from '../../../shared/rules';
import { useGameStore } from '../store/useGameStore';
import { PropertyDrawer } from './PropertyDrawer';
import { TileInspector } from './TileInspector';

const QUICK_EMOJIS = ['😂', '😭', '💸', '🔥', '😎', '🚕'];

const CORNER_POSITIONS = [
  'top-9 left-1.5 sm:top-2.5 sm:left-2.5',       // Player 1: Top-Left
  'top-9 right-1.5 sm:top-2.5 sm:right-2.5',     // Player 2: Top-Right
  'bottom-[104px] left-1.5 sm:bottom-2.5 sm:left-2.5',   // Player 3: Bottom-Left
  'bottom-[104px] right-1.5 sm:bottom-2.5 sm:right-2.5', // Player 4: Bottom-Right
];

export function GameHUD() {
  const {
    room,
    myPlayerId,
    boardView,
    fixedCamera,
    muted,
    dismissedCardSeq,
    goBanner,
    rentBanner,
    spectatorReaction,
    toggleBoardView,
    toggleFixedCamera,
    triggerCameraReset,
    toggleMute,
    dismissCardModal,
    rollDice,
    payBail,
    useJailCard,
    buyProperty,
    passProperty,
    upgradeProperty,
    passUpgrade,
    buyoutProperty,
    passBuyout,
    passTravel,
    chooseFestivalTile,
    passFestival,
    declareBankruptcy,
    endTurn,
    sendReaction,
    restartLobby,
    convertDisconnectedToBot,
  } = useGameStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const [showRollToast, setShowRollToast] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastRollSeqRef = useRef<number>(0);

  const rollSeq = room?.lastDice?.rollSeq ?? 0;
  useEffect(() => {
    if (rollSeq > 0 && rollSeq !== lastRollSeqRef.current) {
      lastRollSeqRef.current = rollSeq;
      setShowRollToast(true);
      const timer = setTimeout(() => setShowRollToast(false), 2600);
      return () => clearTimeout(timer);
    }
  }, [rollSeq]);

  useEffect(() => {
    const deadline = room?.turnDeadline ?? null;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [room?.turnDeadline]);

  if (!room) return null;

  const me = room.players.find((p) => p.id === myPlayerId);
  const isSpectator = !me && room.spectators.some((s) => s.id === myPlayerId);
  const currentPlayer = room.players[room.currentTurnIndex];
  const isMyTurn = currentPlayer?.id === myPlayerId;
  const isHost = room.hostId === myPlayerId;
  const pendingTile = room.pendingTileId !== null ? BOARD_TILES[room.pendingTileId] : null;
  const pendingProp = room.pendingTileId !== null ? room.properties[room.pendingTileId] : null;
  const pendingOwner =
    pendingProp?.ownerId ? room.players.find((p) => p.id === pendingProp.ownerId) : null;
  const buyoutCost =
    pendingTile && pendingProp ? getBuyoutCost(pendingTile, pendingProp) : 0;

  const showCard = room.lastCard && room.lastCard.seq > dismissedCardSeq;
  const winner = room.winnerId ? room.players.find((p) => p.id === room.winnerId) : null;

  const winReasonText =
    room.winReason === 'monopoly_3'
      ? 'Chiến thắng nhờ gom đủ 3 Cụm Màu Độc Quyền!'
      : room.winReason === 'all_stations'
      ? 'Chiến thắng nhờ thâu tóm cả 4 Bến / Sân Bay!'
      : room.winReason === 'team_monopoly_3'
      ? 'Cả đội hợp sức gom đủ 3 Cụm Màu Độc Quyền!'
      : room.winReason === 'team_stations'
      ? 'Cả đội chiếm trọn cả 4 Bến / Sân Bay!'
      : room.winReason === 'team_eliminated'
      ? 'Toàn bộ đội đối thủ đã phá sản!'
      : 'Người chơi cuối cùng trụ vững trên thương trường!';

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}?room=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendReaction('💬', chatText.trim());
    setChatText('');
    setShowReactions(false);
  };

  return (
    <>
      {/* Subtle Top-Center Room Code & Round 1 Badge */}
      <div className="hud-top-pill fixed top-1.5 sm:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 sm:gap-1.5 pointer-events-auto">
        <div className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-sky-200 shadow-lg flex items-center gap-2 sm:gap-2.5 text-[11px] sm:text-xs text-slate-800">
          <span className="font-black tracking-widest text-sky-700">{room.roomCode}</span>
          <button
            onClick={handleCopyInvite}
            className="text-slate-500 hover:text-sky-600 flex items-center"
            title="Copy link mời bạn"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          {room.gameMode === 'team_2v2' && (
            <span className="pl-2 border-l border-slate-300 font-extrabold text-sky-700 whitespace-nowrap">
              🤝 Đấu Cặp
            </span>
          )}
          {room.spectators.length > 0 && (
            <span className="pl-2 border-l border-slate-300 font-extrabold text-sky-600 whitespace-nowrap inline-flex items-center gap-1">
              <Eye className="w-3 h-3" />
              {room.spectators.length}
            </span>
          )}
          {room.lastDice && (
            <span className="pl-2 border-l border-slate-300 font-extrabold text-slate-700 whitespace-nowrap">
              {room.diceCount === 1 || room.lastDice.d2 === 0
                ? `🎲 ${room.lastDice.d1} bước`
                : `🎲 ${room.lastDice.d1} + ${room.lastDice.d2} = ${
                    room.lastDice.d1 + room.lastDice.d2
                  }`}
            </span>
          )}
        </div>

        {isMyTurn && me && me.lapsCompleted < 1 && (
          <div className="hud-round1-badge hidden sm:block px-3 py-0.5 rounded-full bg-slate-900/85 text-amber-300 text-[11px] font-bold shadow whitespace-nowrap pointer-events-none">
            🔒 Vòng 1: Qua Khởi Hành để mở mua đất
          </div>
        )}
      </div>

      {/* Action Icons: Horizontal row above bottom button on mobile, right-side column on desktop */}
      <div className="hud-toolbar fixed bottom-[56px] left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-auto sm:right-3 sm:top-1/2 sm:-translate-y-1/2 z-20 flex flex-row sm:flex-col gap-2 sm:gap-2.5 pointer-events-auto">
        {!isSpectator && (
          <button
            onClick={() => setDrawerOpen(true)}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-white text-slate-900 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
            title="Tài sản của bạn"
          >
            <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}

        <button
          onClick={() => {
            setShowReactions((v) => !v);
            setShowLogs(false);
          }}
          className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-sky-300 to-sky-500 border-2 border-white text-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
          title="Thả emoji & cà khịa"
        >
          <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <button
          onClick={() => {
            setShowLogs((v) => !v);
            setShowReactions(false);
          }}
          className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-b from-indigo-400 to-indigo-600 border-2 border-white text-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
          title="Nhật ký ván đấu"
        >
          <ScrollText className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <button
          onClick={toggleBoardView}
          className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-[11px] sm:text-xs font-black hover:scale-105 active:scale-95 transition ${
            boardView === '2d'
              ? 'bg-gradient-to-b from-cyan-400 to-sky-600 text-white'
              : 'bg-white text-slate-800'
          }`}
          title={boardView === '2d' ? 'Đang ở bàn cờ 2D — bấm để sang 3D' : 'Đang ở bàn cờ 3D — bấm để về 2D'}
        >
          {boardView === '2d' ? '2D' : '3D'}
        </button>

        {boardView === '3d' && (
          <button
            onClick={toggleFixedCamera}
            className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 border-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition ${
              fixedCamera
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white'
                : 'bg-white text-slate-700'
            }`}
            title={fixedCamera ? 'Mặt bàn đang cố định — bấm để xoay tự do' : 'Đang xoay tự do — bấm để cố định'}
          >
            {fixedCamera ? <Lock className="w-4 h-4 sm:w-5 sm:h-5" /> : <Unlock className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
        )}

        {boardView === '3d' && !fixedCamera && (
          <button
            onClick={triggerCameraReset}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white border-2 border-sky-200 text-slate-700 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
            title="Đặt lại góc nhìn"
          >
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}

        <button
          onClick={toggleMute}
          className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white border-2 border-sky-200 text-slate-700 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
          title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        >
          {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" />}
        </button>
      </div>

      {/* 4 Corner ZingPlay-Style White Cards with Colored Bottom Ribbon */}
      {room.players.slice(0, 4).map((p, idx) => {
        const isTurn = idx === room.currentTurnIndex && !p.bankrupt;
        const tokenInfo = TOKEN_OPTIONS.find((t) => t.id === p.token);
        const propCount = Object.values(room.properties).filter((pr) => pr.ownerId === p.id).length;
        const monopolies =
          room.gameMode === 'team_2v2'
            ? countTeamMonopolies(p.team, room.players, room.properties)
            : countCompletedMonopolies(p.id, room.properties);
        const stations =
          room.gameMode === 'team_2v2'
            ? countTeamStations(p.team, room.players, room.properties)
            : countOwnedStations(p.id, room.properties);
        const cornerClass = CORNER_POSITIONS[idx];
        const isRentPayer = rentBanner?.payerId === p.id;
        const isRentOwner = rentBanner?.ownerId === p.id;

        return (
          <div
            key={p.id}
            className={`hud-card-${idx} fixed ${cornerClass} z-20 w-[47vw] max-w-[178px] sm:w-44 xl:w-52 rounded-xl sm:rounded-2xl overflow-hidden shadow-xl border-2 transition pointer-events-auto ${
              p.bankrupt
                ? 'bg-slate-200/80 border-slate-400 opacity-55'
                : isRentPayer
                ? 'bg-rose-50 border-rose-500 ring-4 ring-rose-500/70 animate-rent-shake'
                : isRentOwner
                ? 'bg-emerald-50 border-emerald-500 ring-4 ring-emerald-400/70'
                : isTurn
                ? 'bg-white border-amber-400 ring-4 ring-amber-300/60'
                : 'bg-white/95 border-white'
            }`}
          >
            <div className="p-1.5 sm:p-2 flex items-center justify-between gap-1.5 sm:gap-2">
              <div
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center text-sm sm:text-lg shrink-0 relative bg-slate-100 border-2"
                style={{ borderColor: p.color }}
              >
                {tokenInfo?.emoji ?? '🎲'}
                {isTurn && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border border-white animate-ping" />
                )}
              </div>

              <div className="flex-1 text-right min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 leading-tight flex items-center justify-end gap-1">
                  <span className={p.money < 0 ? 'text-rose-600' : 'text-slate-900'}>
                    {p.money.toLocaleString('vi-VN')}M
                  </span>
                  <span className="text-[10px] sm:text-xs">💵</span>
                </div>
                {isRentPayer && rentBanner && (
                  <div className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black shadow-md animate-float-money">
                    <span>💸 -{rentBanner.amount}M</span>
                  </div>
                )}
                {isRentOwner && rentBanner && (
                  <div className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black shadow-md animate-float-money">
                    <span>💵 +{rentBanner.amount}M</span>
                  </div>
                )}
                {!p.bankrupt && (
                  <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 flex items-center justify-end gap-1 sm:gap-1.5 mt-0.5">
                    <span>{propCount} đất</span>
                    <span>🎨{monopolies}/3</span>
                    <span>🚆{stations}/4</span>
                  </div>
                )}
              </div>
            </div>

            {/* Colored Player Name Ribbon */}
            <div
              className="px-2.5 py-1 flex items-center justify-between text-white text-[11px] font-extrabold"
              style={{ backgroundColor: p.color }}
            >
              <span className="truncate flex items-center gap-1">
                {room.gameMode === 'team_2v2' && (
                  <span className="px-1 rounded bg-black/25 text-[9px] shrink-0">
                    {p.team === 1 ? 'Đội A' : 'Đội B'}
                  </span>
                )}
                {p.name}
                {p.isBot && <Bot className="w-3 h-3 shrink-0" />}
                {p.lapsCompleted < 1 && !p.bankrupt && <span className="opacity-90">🔒V1</span>}
                {p.inJail && <span>⛓️</span>}
              </span>
              {isTurn && (
                <span className="px-1.5 py-0.2 rounded bg-black/25 text-[10px] tabular-nums shrink-0">
                  {secondsLeft !== null ? `${secondsLeft}s` : 'Lượt'}
                </span>
              )}
            </div>

            {!p.connected && !p.isBot && !p.bankrupt && isHost && (
              <button
                onClick={() => convertDisconnectedToBot(p.id)}
                className="w-full py-1 bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold"
              >
                Mất kết nối — Giao Bot
              </button>
            )}
          </div>
        );
      })}

      {/* Collapsible Event Log Popover */}
      {showLogs && (
        <div className="hud-popover-center fixed bottom-28 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-auto sm:top-14 sm:right-16 z-30 w-80 max-w-[90vw] bg-white/95 backdrop-blur-xl border-2 border-sky-200 rounded-2xl p-3.5 shadow-2xl pointer-events-auto text-slate-800">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 mb-2">
            Diễn biến ván đấu
          </div>
          <div className="h-48 overflow-y-auto space-y-1.5 pr-1 text-xs">
            {room.logs.map((entry) => {
              const colorClass =
                entry.tone === 'money'
                  ? 'text-emerald-700 font-semibold'
                  : entry.tone === 'danger'
                  ? 'text-rose-600 font-semibold'
                  : entry.tone === 'card'
                  ? 'text-amber-700 font-semibold'
                  : entry.tone === 'win'
                  ? 'text-indigo-700 font-black'
                  : 'text-slate-700';
              return (
                <div key={entry.id} className={`${colorClass} leading-snug`}>
                  • {entry.text}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Reactions & Quick Chat Popover */}
      {showReactions && (
        <div className="hud-popover-center fixed bottom-28 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:right-16 z-30 w-72 max-w-[90vw] bg-white/95 backdrop-blur-xl border-2 border-sky-200 rounded-2xl p-3 shadow-2xl space-y-2 pointer-events-auto">
          <div className="flex items-center justify-between gap-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => {
                  sendReaction(em);
                  setShowReactions(false);
                }}
                className="flex-1 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-base transition active:scale-90"
              >
                {em}
              </button>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-1.5">
            <input
              type="text"
              maxLength={45}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Cà khịa nhanh..."
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Top-Center Floating Event Banners */}
      {(goBanner || rentBanner || spectatorReaction || (showRollToast && room.lastDice)) && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none">
          {spectatorReaction && (
            <div className="animate-bounce px-4 py-1.5 rounded-2xl bg-slate-900/90 border-2 border-sky-400 shadow-2xl text-white text-xs font-bold flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-sky-300">{spectatorReaction.playerName}:</span>
              <span>{spectatorReaction.emoji}</span>
              {spectatorReaction.text && <span>{spectatorReaction.text}</span>}
            </div>
          )}
          {showRollToast && room.lastDice && (
            <div className="animate-bounce px-5 py-2 rounded-2xl bg-white/95 border-2 border-sky-400 shadow-2xl flex items-center gap-3">
              <span className="text-2xl">🎲</span>
              <div>
                <div className="text-[11px] font-bold text-slate-500">
                  {room.players.find((p) => p.id === room.lastDice?.playerId)?.name ?? 'Người chơi'} vừa tung
                </div>
                <div className="text-base font-black text-slate-900 leading-tight">
                  Đi{' '}
                  <span className="text-sky-600 text-xl">
                    {room.lastDice.d1 + room.lastDice.d2} bước
                  </span>{' '}
                  {room.diceCount === 2 && room.lastDice.d2 > 0 && (
                    <span className="text-xs font-bold text-slate-500">
                      ({room.lastDice.d1} + {room.lastDice.d2})
                    </span>
                  )}
                  {room.lastDice.isDouble && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                      ĐÔI!
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {goBanner && (
            <div className="animate-bounce px-5 py-2 rounded-2xl bg-emerald-600 border-2 border-white shadow-2xl flex items-center gap-3 text-white">
              <span className="text-2xl">🏁</span>
              <div>
                <div className="text-xs font-extrabold text-emerald-100">
                  {goBanner.playerName} qua ô Khởi Hành!
                </div>
                <div className="text-base font-black leading-tight">
                  Nhận <span className="text-amber-300">+{goBanner.amount}M</span>
                  {goBanner.unlockedRound2 && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                      🔓 MỞ KHÓA MUA ĐẤT!
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {rentBanner && (
            <div className="animate-bounce px-5 py-2 rounded-2xl bg-rose-600 border-2 border-white shadow-2xl flex items-center gap-3 text-white">
              <span className="text-2xl">💸</span>
              <div>
                <div className="text-xs font-extrabold text-rose-100">
                  {rentBanner.payerName} đạp trúng {rentBanner.tileName} của {rentBanner.ownerName}!
                </div>
                <div className="text-base font-black leading-tight">
                  Trừ <span className="text-amber-300">-{rentBanner.amount}M</span>
                  <span className="text-xs font-bold text-emerald-200 ml-2">
                    ({rentBanner.ownerName} +{rentBanner.amount}M)
                  </span>
                  {rentBanner.isFestival && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                      🎉 LỄ HỘI x2
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Center Glossy Action Controls */}
      <div className="hud-actions fixed bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[92vw] sm:w-[calc(100vw-28rem)] min-w-[230px] max-w-sm pointer-events-auto">
        {isMyTurn && room.phase === 'awaiting_buy' && pendingTile && (
          <div className="mb-2.5 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-sky-400 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                {pendingTile.colorGroup && (
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: COLOR_GROUP_HEX[pendingTile.colorGroup] }}
                  />
                )}
                <span className="font-black text-sm sm:text-base">{pendingTile.name}</span>
              </div>
              <span className="font-black text-sky-700 text-sm sm:text-base">{pendingTile.price}M</span>
            </div>
            <p className="text-xs text-slate-500 mb-2.5">
              Ô đất này chưa có chủ. Bạn có muốn mua không?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={buyProperty}
                className="py-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-white font-black text-xs sm:text-sm shadow-md border border-emerald-300"
              >
                💰 Mua ({pendingTile.price}M)
              </button>
              <button
                onClick={passProperty}
                className="py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs sm:text-sm"
              >
                Bỏ qua
              </button>
            </div>
          </div>
        )}

        {isMyTurn && room.phase === 'awaiting_upgrade' && pendingTile && pendingProp && pendingTile.houseCost && (
          <div className="mb-2.5 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-emerald-500 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                {pendingTile.colorGroup && (
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: COLOR_GROUP_HEX[pendingTile.colorGroup] }}
                  />
                )}
                <span className="font-black text-sm sm:text-base">
                  🏠 Nâng cấp {pendingTile.name}?
                </span>
              </div>
              <span className="font-black text-emerald-700 text-sm sm:text-base">
                {pendingTile.houseCost}M
              </span>
            </div>
            <p className="text-xs text-slate-600 mb-2.5">
              {pendingProp.houses === 0 ? 'Đất trống' : `Nhà cấp ${pendingProp.houses}`} ➔{' '}
              <b className="text-emerald-700">
                {pendingProp.houses + 1 === 5 ? 'Khách sạn 🏨' : `Nhà cấp ${pendingProp.houses + 1}`}
              </b>
              {pendingTile.rents && (
                <span className="text-slate-500">
                  {' '}
                  (Tiền thuê: {pendingTile.rents[pendingProp.houses]}M ➔{' '}
                  <b className="text-sky-700">{pendingTile.rents[pendingProp.houses + 1]}M</b>)
                </span>
              )}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={upgradeProperty}
                className="py-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-white font-black text-xs sm:text-sm shadow-md border border-emerald-300"
              >
                {pendingProp.houses + 1 === 5 ? '🏨' : '🏠'}{' '}
                {pendingProp.houses === 0 ? 'Mua nhà' : 'Nâng cấp'} (-{pendingTile.houseCost}M)
              </button>
              <button
                onClick={passUpgrade}
                className="py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs sm:text-sm"
              >
                Bỏ qua
              </button>
            </div>
          </div>
        )}

        {isMyTurn && room.phase === 'awaiting_buyout' && pendingTile && pendingOwner && (
          <div className="mb-2.5 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-orange-400 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-black text-sm sm:text-base">
                🤝 Mua lại {pendingTile.name}?
              </span>
              <span className="font-black text-orange-600 text-sm sm:text-base">{buyoutCost}M</span>
            </div>
            <p className="text-xs text-slate-600 mb-2.5">
              Đang thuộc về <b style={{ color: pendingOwner.color }}>{pendingOwner.name}</b>. Trả {buyoutCost}M để thu mua lại ngay!
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={buyoutProperty}
                className="py-2 rounded-xl bg-gradient-to-b from-orange-400 to-orange-600 text-white font-black text-xs sm:text-sm shadow-md"
              >
                🤝 Mua lại ({buyoutCost}M)
              </button>
              <button
                onClick={passBuyout}
                className="py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs sm:text-sm"
              >
                Bỏ qua
              </button>
            </div>
          </div>
        )}

        {isMyTurn && room.phase === 'awaiting_travel' && (
          <div className="mb-2.5 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-sky-500 shadow-2xl text-center space-y-2 text-slate-900">
            <div className="font-black text-sky-700 text-sm">
              ✈️ Chuyến Bay Vòng Quanh!
            </div>
            <p className="text-xs text-slate-600">
              Bấm vào <b>BẤT KỲ Ô NÀO</b> trên bàn cờ để bay thẳng tới đó!
            </p>
            <button
              onClick={passTravel}
              className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs"
            >
              Không bay (Ở lại đây)
            </button>
          </div>
        )}

        {isMyTurn && room.phase === 'awaiting_festival' && (
          <div className="mb-2.5 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-amber-500 shadow-2xl text-center space-y-2 text-slate-900">
            <div className="font-black text-amber-600 text-sm">
              🏆 Đấu Trường Giải Đấu Thế Giới!
            </div>
            <p className="text-xs text-slate-600">
              Bấm vào <b>1 ô đất CỦA BẠN</b> (viền vàng) trên bàn cờ để nhân đôi tiền thuê (x2)!
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => {
                  const owned = BOARD_TILES.filter(
                    (t) =>
                      (t.type === 'property' || t.type === 'station' || t.type === 'utility') &&
                      room.properties[t.id]?.ownerId === myPlayerId &&
                      !room.properties[t.id]?.mortgaged
                  );
                  if (owned.length > 0) {
                    const best = owned.reduce((a, b) => ((b.price ?? 0) > (a.price ?? 0) ? b : a));
                    chooseFestivalTile(best.id);
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-extrabold text-xs shadow"
              >
                ⚡ Chọn ô đắt nhất
              </button>
              <button
                onClick={passFestival}
                className="px-3.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs"
              >
                Bỏ qua
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {isSpectator ? (
            <div className="px-4 py-2 rounded-2xl bg-slate-900/85 border-2 border-sky-400/70 shadow-xl text-xs font-extrabold text-sky-200 flex items-center gap-2">
              <Eye className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Đang xem • Lượt {currentPlayer?.name ?? '...'}</span>
            </div>
          ) : !isMyTurn ? (
            <div className="px-5 py-2.5 rounded-2xl bg-white/90 border-2 border-white shadow-xl text-xs font-extrabold text-slate-700 flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full animate-ping"
                style={{ backgroundColor: currentPlayer?.color ?? '#64748B' }}
              />
              Đang chờ {currentPlayer?.name ?? '...'}
            </div>
          ) : room.phase === 'waiting_roll' ? (
            <div className="w-full flex flex-col items-center gap-1.5">
              {me?.inJail && (
                <div className="flex gap-2">
                  <button
                    disabled={me.money < JAIL_BAIL}
                    onClick={payBail}
                    className="px-3.5 py-1.5 rounded-xl bg-white border-2 border-amber-400 text-amber-700 text-xs font-extrabold shadow disabled:opacity-40"
                  >
                    Đóng {JAIL_BAIL}M ra tù
                  </button>
                  {me.jailFreeCards > 0 && (
                    <button
                      onClick={useJailCard}
                      className="px-3.5 py-1.5 rounded-xl bg-white border-2 border-sky-400 text-sky-700 text-xs font-extrabold shadow"
                    >
                      🎫 Thẻ Ra Tù
                    </button>
                  )}
                </div>
              )}
              <button
                onClick={rollDice}
                className="w-full py-3 px-6 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] hover:from-[#60A5FA] hover:to-[#0369A1] text-white font-black text-base shadow-[0_6px_0_#075985] border-2 border-white/80 flex items-center justify-center gap-2 active:translate-y-1 active:shadow-[0_2px_0_#075985] transition"
              >
                <Dices className="w-5 h-5" />
                {me?.inJail
                  ? room.diceCount === 1
                    ? 'TUNG 6 ĐỂ RA TÙ'
                    : 'TUNG ĐÔI RA TÙ'
                  : 'TUNG XÚC XẮC'}
              </button>
            </div>
          ) : room.phase === 'awaiting_debt' ? (
            <div className="w-full p-3 rounded-2xl bg-white/95 border-2 border-rose-500 shadow-xl space-y-2 text-center">
              <div className="text-xs font-extrabold text-rose-600">
                ⚠️ Đang âm {me?.money}M! Hãy bán nhà / thế chấp đất.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs"
                >
                  Tài sản
                </button>
                <button
                  onClick={declareBankruptcy}
                  className="py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs"
                >
                  🏳️ Phá sản
                </button>
              </div>
            </div>
          ) : room.phase === 'ready_end_turn' ? (
            <button
              onClick={endTurn}
              className={`w-full py-3 px-6 rounded-2xl font-black text-base text-white border-2 border-white/80 active:translate-y-1 transition ${
                room.extraRoll
                  ? 'bg-gradient-to-b from-amber-400 to-orange-500 shadow-[0_6px_0_#C2410C]'
                  : 'bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-[0_6px_0_#065F46]'
              }`}
            >
              {room.extraRoll ? '🎲 TUNG THÊM (ĐÔI!)' : '✅ KẾT THÚC LƯỢT'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Card Modal */}
      {showCard && room.lastCard && (
        <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div
            className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl border-4 text-center bg-white text-slate-900 ${
              room.lastCard.deck === 'chance' ? 'border-orange-400' : 'border-sky-500'
            }`}
          >
            <div className="text-4xl mb-2">
              {room.lastCard.deck === 'chance' ? '🎡' : '🎁'}
            </div>
            <div
              className={`text-xs font-extrabold uppercase tracking-widest ${
                room.lastCard.deck === 'chance' ? 'text-orange-600' : 'text-sky-600'
              }`}
            >
              {room.lastCard.deck === 'chance' ? 'Thẻ Cơ Hội' : 'Thẻ Khí Vận'} •{' '}
              {room.lastCard.playerName}
            </div>
            <h3 className="text-xl font-black mt-2">{room.lastCard.title}</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {room.lastCard.description}
            </p>
            <button
              onClick={() => dismissCardModal(room.lastCard!.seq)}
              className="mt-5 w-full py-2.5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white font-black text-sm shadow-md"
            >
              Đã hiểu!
            </button>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {room.status === 'finished' && winner && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-4 border-amber-400 rounded-3xl p-8 text-center shadow-2xl text-slate-900">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center text-amber-500 mb-4">
              <Trophy className="w-9 h-9" />
            </div>
            <div className="text-xs font-extrabold uppercase tracking-widest text-amber-600">
              Ván Đấu Kết Thúc
            </div>
            <h2 className="text-2xl font-black mt-2">
              {room.gameMode === 'team_2v2' && room.winningTeam
                ? `${room.winningTeam === 1 ? '🔵 ĐỘI A' : '🔴 ĐỘI B'} CHIẾN THẮNG!`
                : `${winner.name} là Đại Tỷ Phú!`}
            </h2>
            <p className="text-xs font-bold text-sky-700 mt-1.5">{winReasonText}</p>
            <p className="text-sm text-slate-600 mt-2">
              Tổng tiền mặt còn lại: <strong className="text-emerald-600">{winner.money}M</strong>
            </p>
            {isHost ? (
              <button
                onClick={restartLobby}
                className="mt-6 w-full py-3.5 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-white font-black text-sm shadow-lg"
              >
                🔄 Quay Về Sảnh Chờ (Chơi Ván Mới)
              </button>
            ) : (
              <div className="mt-6 text-xs text-slate-500">
                Đang chờ chủ phòng mở ván mới...
              </div>
            )}
          </div>
        </div>
      )}

      <TileInspector />
      <PropertyDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
