import { Bot, Check, Copy, Crown, Eye, Play, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PLAYER_COLORS, TOKEN_OPTIONS } from '../../../shared/boardData';
import { useGameStore } from '../store/useGameStore';

export function HomeAndLobby() {
  const {
    connected,
    room,
    myPlayerId,
    error,
    clearError,
    createRoom,
    joinRoom,
    switchRole,
    updateSetup,
    toggleTurnTimer,
    updateLobbySettings,
    setPlayerTeam,
    addBot,
    removePlayer,
    startGame,
  } = useGameStore();

  const [playerName, setPlayerName] = useState(() => {
    return sessionStorage.getItem('ctp_player_name') || '';
  });
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room')?.toUpperCase() || '';
  });
  const [customMoneyInput, setCustomMoneyInput] = useState('1500');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (room?.startingMoney) {
      setCustomMoneyInput(String(room.startingMoney));
    }
  }, [room?.startingMoney]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) setJoinCode(code.toUpperCase());
  }, []);

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}?room=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  if (!room) {
    return (
      <div className="h-dvh w-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-950/60 via-stone-950 to-stone-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900/85 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-6">
            <img
              src="/logo-fox.png"
              alt="Logo Cáo Tỷ Phú"
              className="w-24 h-24 mx-auto mb-2.5 rounded-full drop-shadow-[0_6px_18px_rgba(251,191,36,0.4)]"
            />
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold mb-2">
              🦊 CÁO TỶ PHÚ • ONLINE
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Cáo Tỷ Phú <span className="text-amber-400">Việt Nam</span>
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              Bản chuẩn 40 ô • Chơi online cùng bạn bè hoặc thử sức với Bot
            </p>
          </div>

          <div className="mb-4 flex items-center justify-center gap-2 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`}
            />
            <span className="text-slate-400">
              {connected ? 'Đã kết nối máy chủ' : 'Đang kết nối máy chủ...'}
            </span>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-2">
              <span>{error}</span>
              <button onClick={clearError} className="underline font-bold">
                Đóng
              </button>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Tên hiển thị của bạn
              </label>
              <input
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="VD: Hoàng Tỷ Phú"
                className="w-full px-4 py-3 rounded-xl bg-slate-800/90 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 text-sm font-medium"
              />
            </div>

            <button
              disabled={!connected || busy}
              onClick={async () => {
                setBusy(true);
                await createRoom(playerName);
                setBusy(false);
              }}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
            >
              ✨ Tạo Phòng Mới (Mời Bạn Bè)
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800" />
              <span className="flex-shrink mx-3 text-xs text-slate-500 font-semibold">HOẶC</span>
              <div className="flex-grow border-t border-slate-800" />
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Mã phòng (VD: AB12)"
                className="flex-1 min-w-[120px] px-4 py-3 rounded-xl bg-slate-800/90 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 text-sm font-bold tracking-widest uppercase"
              />
              <button
                disabled={!connected || busy || !joinCode.trim()}
                onClick={async () => {
                  setBusy(true);
                  await joinRoom(joinCode, playerName, false);
                  setBusy(false);
                }}
                className="px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition disabled:opacity-50"
              >
                Vào Chơi
              </button>
              <button
                disabled={!connected || busy || !joinCode.trim()}
                onClick={async () => {
                  setBusy(true);
                  await joinRoom(joinCode, playerName, true);
                  setBusy(false);
                }}
                className="px-3.5 py-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-extrabold text-sm transition disabled:opacity-50 inline-flex items-center gap-1.5"
                title="Vào xem trận đấu không cần tham gia chơi"
              >
                <Eye className="w-4 h-4" />
                Xem
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Nếu phòng đang chơi hoặc đủ 4 người, bấm <b className="text-sky-300">Xem</b> (hoặc Vào Chơi) sẽ vào thẳng chế độ Người xem.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const me = room.players.find((p) => p.id === myPlayerId);
  const mySpectator = room.spectators.find((s) => s.id === myPlayerId);
  const isHost = room.hostId === myPlayerId;

  return (
    <div className="h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-950/55 via-stone-950 to-stone-950 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="w-full max-w-2xl max-h-[94vh] flex flex-col bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl">
        {/* Room Header */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src="/logo-fox.png"
              alt="Cáo Tỷ Phú"
              className="w-11 h-11 rounded-full shrink-0 shadow-md"
            />
            <div>
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                🦊 Cáo Tỷ Phú • Phòng Chờ Online
              </div>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-3xl font-black tracking-widest text-white">
                  {room.roomCode}
                </span>
                <button
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-amber-300 transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Đã copy link!' : 'Copy Link Mời'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 bg-slate-800/70 px-3 py-2 rounded-xl border border-slate-700/70">
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400" />
              <span>
                <strong className="text-white">{room.players.length}</strong> / 4 chơi
              </span>
            </span>
            {room.spectators.length > 0 && (
              <span className="flex items-center gap-1 pl-2.5 border-l border-slate-700 text-sky-300">
                <Eye className="w-3.5 h-3.5" />
                <strong>{room.spectators.length}</strong> xem
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4 py-3">
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={clearError} className="underline font-bold">
              Đóng
            </button>
          </div>
        )}

        {/* My Role Banner if Spectating */}
        {mySpectator && (
          <div className="p-3.5 rounded-2xl bg-sky-500/15 border border-sky-400/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-200">
              <Eye className="w-4 h-4 text-sky-400" />
              <span>
                Bạn ({mySpectator.name}) đang ở chế độ <b>Người xem</b>.
              </span>
            </div>
            <button
              disabled={room.players.length >= 4}
              onClick={switchRole}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs disabled:opacity-40 transition"
            >
              🎮 Tham gia chơi ({room.players.length}/4)
            </button>
          </div>
        )}

        {/* My Customization */}
        {me && (
          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Tùy chỉnh nhân vật của bạn
              </div>
              <button
                onClick={switchRole}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-bold transition"
                title="Nhường ghế chơi và chuyển sang làm Người xem"
              >
                <Eye className="w-3.5 h-3.5" />
                Ngồi xem
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {TOKEN_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => updateSetup({ token: t.id })}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                    me.token === t.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <span className="text-base">{t.emoji}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-400 font-semibold">Màu cờ:</span>
              {PLAYER_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => updateSetup({ color: c })}
                  className={`w-7 h-7 rounded-full border-2 transition ${
                    me.color === c ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Player List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Danh sách người chơi
            </span>
            {isHost && room.players.length < 4 && (
              <button
                onClick={addBot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm Bot AI
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {room.players.map((p) => {
              const tokenInfo = TOKEN_OPTIONS.find((t) => t.id === p.token);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/80 border border-slate-700/80"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-inner shrink-0"
                      style={{ backgroundColor: `${p.color}33`, border: `2px solid ${p.color}` }}
                    >
                      {tokenInfo?.emoji ?? '🎲'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-white truncate">{p.name}</span>
                        {p.id === room.hostId && (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        {p.isBot && <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.id === myPlayerId ? 'Bạn' : p.isBot ? 'Máy tự động' : 'Người chơi'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {room.gameMode === 'team_2v2' && (
                      <button
                        disabled={!isHost && p.id !== myPlayerId}
                        onClick={() => setPlayerTeam(p.id, p.team === 1 ? 2 : 1)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition disabled:opacity-75 ${
                          p.team === 1
                            ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                            : 'bg-rose-500/20 border-rose-400 text-rose-300'
                        }`}
                        title={isHost || p.id === myPlayerId ? 'Bấm để đổi đội' : ''}
                      >
                        {p.team === 1 ? '🔵 Đội A' : '🔴 Đội B'}
                      </button>
                    )}

                    {isHost && p.id !== myPlayerId && (
                      <button
                        onClick={() => removePlayer(p.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        title="Xóa khỏi phòng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {room.spectators.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="text-[11px] font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                Người xem ({room.spectators.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {room.spectators.map((s) => (
                  <div
                    key={s.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-sky-400/30 text-xs text-slate-200"
                  >
                    <Eye className="w-3 h-3 text-sky-400" />
                    <span className="font-semibold">{s.name}</span>
                    {s.id === room.hostId && <Crown className="w-3 h-3 text-amber-400" />}
                    {s.id === myPlayerId && (
                      <span className="text-[10px] text-sky-300 font-bold">(Bạn)</span>
                    )}
                    {isHost && s.id !== myPlayerId && (
                      <button
                        onClick={() => removePlayer(s.id)}
                        className="ml-1 text-slate-400 hover:text-rose-400"
                        title="Xóa khỏi phòng xem"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Lobby Game Settings (Mode 1v1/2v2, Starting Money, Dice Count, Timer) */}
        <div className="p-3.5 rounded-2xl bg-slate-800/65 border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
              ⚙️ Tùy chỉnh luật ván đấu
            </span>
            {!isHost && (
              <span className="text-[11px] text-slate-400">Chỉ chủ phòng được chỉnh</span>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {/* Game Mode */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-400">Chế độ chơi</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  disabled={!isHost}
                  onClick={() => updateLobbySettings({ gameMode: 'solo' })}
                  className={`py-2 px-2.5 rounded-xl text-xs font-extrabold border transition disabled:opacity-75 ${
                    room.gameMode === 'solo'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300'
                  }`}
                >
                  👤 Solo (Tự do)
                </button>
                <button
                  disabled={!isHost}
                  onClick={() => updateLobbySettings({ gameMode: 'team_2v2' })}
                  className={`py-2 px-2.5 rounded-xl text-xs font-extrabold border transition disabled:opacity-75 ${
                    room.gameMode === 'team_2v2'
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300'
                  }`}
                >
                  🤝 Đấu Cặp (2v2)
                </button>
              </div>
            </div>

            {/* Dice Count + Timer */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-400">Xúc xắc & Thời gian</div>
              <div className="flex gap-1.5">
                <button
                  disabled={!isHost}
                  onClick={() => updateLobbySettings({ diceCount: 1 })}
                  className={`flex-1 py-2 px-2 rounded-xl text-xs font-extrabold border transition disabled:opacity-75 ${
                    room.diceCount === 1
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300'
                  }`}
                >
                  🎲 1 Viên
                </button>
                <button
                  disabled={!isHost}
                  onClick={() => updateLobbySettings({ diceCount: 2 })}
                  className={`flex-1 py-2 px-2 rounded-xl text-xs font-extrabold border transition disabled:opacity-75 ${
                    room.diceCount === 2
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300'
                  }`}
                >
                  🎲🎲 2 Viên
                </button>
                <button
                  disabled={!isHost}
                  onClick={toggleTurnTimer}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition disabled:opacity-75 ${
                    room.turnTimerEnabled
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-400'
                  }`}
                  title="Giới hạn thời gian mỗi lượt"
                >
                  ⏱️ {room.turnTimerEnabled ? '45s' : 'Tắt'}
                </button>
              </div>
            </div>
          </div>

          {/* Starting Money */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-400">Số tiền ban đầu (M)</span>
              <span className="font-extrabold text-emerald-300">{room.startingMoney}M</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1000, 1500, 2000, 3000, 5000].map((amt) => (
                <button
                  key={amt}
                  disabled={!isHost}
                  onClick={() => updateLobbySettings({ startingMoney: amt })}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition disabled:opacity-75 ${
                    room.startingMoney === amt
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300'
                  }`}
                >
                  {amt}M
                </button>
              ))}
              {isHost && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number(customMoneyInput);
                    if (Number.isFinite(parsed) && parsed >= 300) {
                      updateLobbySettings({ startingMoney: parsed });
                    }
                  }}
                  className="flex items-center gap-1 ml-auto"
                >
                  <input
                    type="number"
                    min={300}
                    max={50000}
                    step={100}
                    value={customMoneyInput}
                    onChange={(e) => setCustomMoneyInput(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                  >
                    Đặt
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-300 pt-1 border-t border-slate-700/60">
            {room.gameMode === 'team_2v2'
              ? '🤝 Đấu Cặp: Miễn tiền thuê đất đồng đội • Hết V1 mua đất, qua mỗi vòng +1 cấp nhà khi đạp lên đất mình • 3 cụm màu hoặc 4 Bến/Sân bay là thắng!'
              : '👤 Solo: V1 chưa mua đất • Hết V1 mua đất, hết V2 nhà 1, V3 nhà 2... (chỉ nâng khi đạp lên đất mình) • Thắng bằng 3 cụm màu hoặc 4 Bến/Sân bay.'}
          </div>
        </div>
        </div>

        {/* Sticky Always-Visible Start Button */}
        <div className="shrink-0 pt-3.5 border-t border-slate-800 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-400">
            {isHost
              ? room.players.length < 2
                ? 'Hãy mời ít nhất 1 người bạn hoặc bấm "Thêm Bot AI" để bắt đầu.'
                : 'Mọi người đã sẵn sàng! Bấm Bắt Đầu để lên bàn 3D.'
              : 'Đang chờ chủ phòng bấm Bắt Đầu...'}
          </div>

          {isHost && (
            <button
              disabled={room.players.length < 2}
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20 transition disabled:opacity-40 shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              BẮT ĐẦU CHƠI
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
