import { useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_TILES, COLOR_GROUP_HEX, TOKEN_OPTIONS } from '../../../shared/boardData';
import { BoardTile, Player, ReactionEvent, RoomState } from '../../../shared/types';
import { BoardVisualEffect, useGameStore } from '../store/useGameStore';
import { soundEngine } from '../utils/sound';

const CORNER_UNITS = 1.35;
const TOTAL_UNITS = CORNER_UNITS + 9 + CORNER_UNITS; // 11.7

function trackCenterPercent(index0to10: number): number {
  if (index0to10 === 0) return (CORNER_UNITS * 0.5 / TOTAL_UNITS) * 100;
  if (index0to10 === 10) return ((CORNER_UNITS + 9 + CORNER_UNITS * 0.5) / TOTAL_UNITS) * 100;
  return ((CORNER_UNITS + (index0to10 - 1) + 0.5) / TOTAL_UNITS) * 100;
}

function getTileGridPos(id: number): { col: number; row: number; side: 'bottom' | 'left' | 'top' | 'right' | 'corner' } {
  if (id === 0) return { col: 11, row: 11, side: 'corner' };
  if (id > 0 && id < 10) return { col: 11 - id, row: 11, side: 'bottom' };
  if (id === 10) return { col: 1, row: 11, side: 'corner' };
  if (id > 10 && id < 20) return { col: 1, row: 11 - (id - 10), side: 'left' };
  if (id === 20) return { col: 1, row: 1, side: 'corner' };
  if (id > 20 && id < 30) return { col: 1 + (id - 20), row: 1, side: 'top' };
  if (id === 30) return { col: 11, row: 1, side: 'corner' };
  return { col: 11, row: 1 + (id - 30), side: 'right' };
}

function getTileCenterPercent(id: number): { x: number; y: number } {
  const { col, row } = getTileGridPos(id);
  return {
    x: trackCenterPercent(col - 1),
    y: trackCenterPercent(row - 1),
  };
}

function getTileIcon(tile: BoardTile): string {
  switch (tile.type) {
    case 'go':
      return '🏁';
    case 'jail':
      return '🏝️';
    case 'go_to_jail':
      return '⛓️';
    case 'travel':
      return '✈️';
    case 'chance':
      return '🎡';
    case 'community':
      return '🎁';
    case 'station':
      return tile.id === 35 ? '✈️' : '🚆';
    case 'utility':
      return tile.id === 12 ? '⚡' : '💧';
    case 'tax':
      return '💸';
    default:
      return '';
  }
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const FACE_ROTATIONS: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 0, ry: -90 },
  3: { rx: -90, ry: 0 },
  4: { rx: 90, ry: 0 },
  5: { rx: 0, ry: 90 },
  6: { rx: 0, ry: 180 },
};

const FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateY(0deg) translateZ(22px)',
  2: 'rotateY(90deg) translateZ(22px)',
  3: 'rotateX(90deg) translateZ(22px)',
  4: 'rotateX(-90deg) translateZ(22px)',
  5: 'rotateY(-90deg) translateZ(22px)',
  6: 'rotateY(180deg) translateZ(22px)',
};

function Die3D({
  value,
  rollSeq,
  dieIndex,
  rolling,
  isDouble,
}: {
  value: number;
  rollSeq: number;
  dieIndex: 0 | 1;
  rolling: boolean;
  isDouble: boolean;
}) {
  const [spinTurns, setSpinTurns] = useState(0);
  const lastSeqRef = useRef(rollSeq);

  useEffect(() => {
    if (rollSeq > 0 && rollSeq !== lastSeqRef.current) {
      lastSeqRef.current = rollSeq;
      setSpinTurns((t) => t + 1);
    }
  }, [rollSeq]);

  const face = FACE_ROTATIONS[value] ?? FACE_ROTATIONS[1];
  const rx = spinTurns * 720 + face.rx;
  const ry = spinTurns * (dieIndex === 0 ? 720 : -1080) + face.ry;
  const restTiltY = dieIndex === 0 ? 12 : -12;

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Ground drop shadow */}
      <div
        className={`absolute -bottom-1.5 w-10 h-2.5 rounded-full bg-slate-900/50 blur-[3px] pointer-events-none ${
          rolling ? 'animate-dice-shadow' : 'opacity-40'
        }`}
      />

      {/* Arc jump + landing bounce */}
      <div
        className={`relative w-[44px] h-[44px] ${rolling ? 'animate-dice-bounce' : ''}`}
        style={{ perspective: '650px' }}
      >
        {/* Static subtle isometric viewing tilt so 3D depth is visible at rest */}
        <div
          className="w-full h-full"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(-12deg) rotateY(${restTiltY}deg)`,
          }}
        >
          {/* Tumbling 3D cube */}
          <div
            className="relative w-full h-full"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
              transition: 'transform 720ms cubic-bezier(0.18, 0.88, 0.28, 1)',
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((faceVal) => {
              const pips = PIP_POSITIONS[faceVal] ?? PIP_POSITIONS[1];
              return (
                <div
                  key={faceVal}
                  className={`absolute inset-0 rounded-[7px] border ${
                    isDouble
                      ? 'border-amber-400 bg-gradient-to-br from-amber-50 via-white to-amber-100'
                      : 'border-slate-300 bg-gradient-to-br from-white via-slate-50 to-slate-200'
                  }`}
                  style={{
                    transform: FACE_TRANSFORMS[faceVal],
                    backfaceVisibility: 'hidden',
                    boxShadow: 'inset 0 0 6px rgba(15, 23, 42, 0.14)',
                  }}
                >
                  {pips.map(([x, y], idx) => (
                    <span
                      key={idx}
                      className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 shadow-inner ${
                        faceVal === 1
                          ? 'w-3 h-3 bg-rose-600'
                          : 'w-2 h-2 bg-slate-900'
                      }`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function AnimatedToken2D({
  player,
  isCurrentTurn,
  slotIndex,
  slotCount,
  reaction,
}: {
  player: Player;
  isCurrentTurn: boolean;
  slotIndex: number;
  slotCount: number;
  reaction?: ReactionEvent;
}) {
  const [visualTile, setVisualTile] = useState(player.position);
  const [hopping, setHopping] = useState(false);
  const queueRef = useRef<number[]>([]);
  const visualRef = useRef(player.position);

  useEffect(() => {
    const target = player.position;
    const last =
      queueRef.current.length > 0
        ? queueRef.current[queueRef.current.length - 1]
        : visualRef.current;
    if (target === last) return;

    const forwardSteps = (target - last + 40) % 40;
    if ((player.inJail && forwardSteps > 12) || forwardSteps > 16) {
      queueRef.current.push(target);
    } else {
      for (let s = 1; s <= forwardSteps; s++) {
        queueRef.current.push((last + s) % 40);
      }
    }
  }, [player.position, player.inJail]);

  useEffect(() => {
    const id = setInterval(() => {
      if (queueRef.current.length > 0) {
        const next = queueRef.current.shift()!;
        visualRef.current = next;
        setVisualTile(next);
        setHopping(true);
        soundEngine.playHop(next);
        setTimeout(() => setHopping(false), 120);
      }
    }, 150);
    return () => clearInterval(id);
  }, []);

  if (player.bankrupt) return null;

  const base = getTileCenterPercent(visualTile);
  const offsets: [number, number][] =
    slotCount <= 1
      ? [[0, 0]]
      : slotCount === 2
      ? [
          [-1.5, -0.6],
          [1.5, 0.6],
        ]
      : slotCount === 3
      ? [
          [-1.6, -1.2],
          [1.6, -1.2],
          [0, 1.4],
        ]
      : [
          [-1.5, -1.3],
          [1.5, -1.3],
          [-1.5, 1.3],
          [1.5, 1.3],
        ];
  const [ox, oy] = offsets[slotIndex] ?? [0, 0];
  const tokenInfo = TOKEN_OPTIONS.find((t) => t.id === player.token);

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150 ease-out pointer-events-none z-20"
      style={{
        left: `${base.x + ox}%`,
        top: `${base.y + oy}%`,
      }}
    >
      {reaction && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 animate-bounce px-2 py-0.5 rounded-xl bg-white text-slate-900 shadow-lg border-2 border-amber-400 text-[11px] font-bold whitespace-nowrap flex items-center gap-1 z-30">
          <span>{reaction.emoji}</span>
          {reaction.text && <span>{reaction.text}</span>}
        </div>
      )}

      <div
        className={`board-token w-5 h-5 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[11px] sm:text-base shadow-lg border-2 border-white transition-transform ${
          hopping ? '-translate-y-2 scale-110' : ''
        } ${isCurrentTurn ? 'ring-2 sm:ring-4 ring-amber-400/80' : ''}`}
        style={{ backgroundColor: player.color }}
      >
        {tokenInfo?.emoji ?? '🎲'}
      </div>
    </div>
  );
}

function TileEffectOverlay({
  effect,
  side,
}: {
  effect: BoardVisualEffect;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}) {
  const isGo = effect.kind === 'go_bonus';
  const isRent = effect.kind === 'rent';
  const isSell = effect.kind === 'sell';
  const offsetClass = side === 'top' ? 'translate-y-2' : '-translate-y-3';

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
      <span
        className={`absolute w-10 h-10 rounded-full ${
          isRent ? 'animate-rent-ring border-2 border-rose-400' : 'animate-ping opacity-75'
        }`}
        style={{ backgroundColor: isRent ? 'rgba(244, 63, 94, 0.35)' : effect.color }}
      />
      <div
        className={`relative ${offsetClass} animate-float-money px-2 py-0.5 rounded-xl border-2 shadow-2xl text-center whitespace-nowrap ${
          isGo
            ? 'bg-emerald-600 border-amber-300 text-white'
            : isRent
            ? 'bg-gradient-to-r from-rose-600 to-red-600 border-amber-300 text-white ring-2 ring-rose-300/70'
            : isSell
            ? 'bg-amber-600 border-amber-200 text-white'
            : 'bg-slate-900 border-amber-400 text-amber-300'
        }`}
      >
        <div className={`${isRent ? 'text-[11px]' : 'text-[10px]'} font-black leading-tight`}>
          {isGo ? '🏁 ' : isRent ? '💸 ' : isSell ? '💵 ' : '✨ '}
          {effect.label}
        </div>
        {effect.sublabel && (
          <div className="text-[8.5px] font-bold opacity-95 leading-tight">{effect.sublabel}</div>
        )}
      </div>
    </div>
  );
}

export function Board2D({ room }: { room: RoomState }) {
  const selectedTileId = useGameStore((s) => s.selectedTileId);
  const setSelectedTileId = useGameStore((s) => s.setSelectedTileId);
  const travelToTile = useGameStore((s) => s.travelToTile);
  const chooseFestivalTile = useGameStore((s) => s.chooseFestivalTile);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const reactionsByPlayer = useGameStore((s) => s.reactionsByPlayer);
  const boardEffects = useGameStore((s) => s.boardEffects);
  const rentBanner = useGameStore((s) => s.rentBanner);

  const [diceRolling, setDiceRolling] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastSeqRef = useRef<number>(room.lastDice?.rollSeq ?? 0);

  useEffect(() => {
    const seq = room.lastDice?.rollSeq ?? 0;
    if (seq > 0 && seq !== lastSeqRef.current) {
      lastSeqRef.current = seq;
      setDiceRolling(true);
      const t = setTimeout(() => setDiceRolling(false), 760);
      return () => clearTimeout(t);
    }
  }, [room.lastDice?.rollSeq]);

  useEffect(() => {
    const deadline = room.turnDeadline ?? null;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room.turnDeadline]);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    room.players.forEach((p) => map.set(p.id, p));
    return map;
  }, [room.players]);

  const currentPlayer = room.players[room.currentTurnIndex];
  const isMyTravelTurn = room.phase === 'awaiting_travel' && currentPlayer?.id === myPlayerId;
  const isMyFestivalTurn = room.phase === 'awaiting_festival' && currentPlayer?.id === myPlayerId;
  const activePlayers = room.players.filter((p) => !p.bankrupt);

  return (
    <div className="board-2d-wrap w-full h-full flex items-center justify-center pt-[96px] pb-[168px] sm:pt-[70px] sm:pb-[82px] px-1 sm:px-2">
      <div
        className={`board-2d-frame relative aspect-square rounded-xl sm:rounded-2xl bg-slate-500 p-1 sm:p-1.5 shadow-2xl border-2 sm:border-4 select-none transition-colors ${
          rentBanner ? 'animate-rent-shake border-rose-400' : 'border-white/80'
        }`}
        style={{
          minWidth: '280px',
        }}
      >
        <div
          className="relative w-full h-full grid gap-[2px] bg-slate-400 rounded-xl overflow-hidden"
          style={{
            gridTemplateColumns: 'minmax(0, 1.35fr) repeat(9, minmax(0, 1fr)) minmax(0, 1.35fr)',
            gridTemplateRows: 'minmax(0, 1.35fr) repeat(9, minmax(0, 1fr)) minmax(0, 1.35fr)',
          }}
        >
          {/* 40 Board Tiles */}
          {BOARD_TILES.map((tile) => {
            const { col, row, side } = getTileGridPos(tile.id);
            const prop = room.properties[tile.id];
            const owner = prop?.ownerId ? playerMap.get(prop.ownerId) : undefined;
            const isSelected = selectedTileId === tile.id;
            const isCurrentStanding = currentPlayer?.position === tile.id;
            const isFestival = room.festivalTileId === tile.id;
            const canTravelHere = isMyTravelTurn && tile.id !== 20;
            const canFestivalHere =
              isMyFestivalTurn && prop?.ownerId === myPlayerId && !prop?.mortgaged;
            const tileEffects = boardEffects.filter((e) => e.tileId === tile.id);
            const isRentHit = rentBanner?.tileId === tile.id;

            const isCorner = side === 'corner';
            const barColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : null;

            const cornerBg =
              tile.type === 'go'
                ? 'bg-lime-100'
                : tile.type === 'travel'
                ? 'bg-sky-100'
                : tile.type === 'go_to_jail'
                ? 'bg-rose-100'
                : tile.type === 'jail'
                ? 'bg-amber-50'
                : tile.type === 'chance'
                ? 'bg-amber-50'
                : tile.type === 'community'
                ? 'bg-sky-50'
                : tile.type === 'tax'
                ? 'bg-rose-50'
                : 'bg-white';

            // Inner-facing color strip placement
            const barPositionClass =
              side === 'bottom'
                ? 'board-color-strip-h top-0 left-0 right-0 h-1.5 sm:h-3'
                : side === 'top'
                ? 'board-color-strip-h bottom-0 left-0 right-0 h-1.5 sm:h-3'
                : side === 'left'
                ? 'board-color-strip-v top-0 bottom-0 right-0 w-1.5 sm:w-3'
                : 'board-color-strip-v top-0 bottom-0 left-0 w-1.5 sm:w-3';

            const contentPaddingClass =
              barColor && side === 'bottom'
                ? 'pt-2 sm:pt-3 pb-0.5 px-0.5'
                : barColor && side === 'top'
                ? 'pb-2 sm:pb-3 pt-0.5 px-0.5'
                : barColor && side === 'left'
                ? 'pr-2 sm:pr-3 pl-0.5 py-0.5'
                : barColor && side === 'right'
                ? 'pl-2 sm:pl-3 pr-0.5 py-0.5'
                : 'p-0.5 sm:p-1';

            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  if (canTravelHere) travelToTile(tile.id);
                  else if (canFestivalHere) chooseFestivalTile(tile.id);
                  else setSelectedTileId(tile.id);
                }}
                style={{
                  gridColumn: col,
                  gridRow: row,
                  backgroundColor: owner && !prop?.mortgaged ? `${owner.color}18` : undefined,
                }}
                className={`relative w-full h-full min-w-0 min-h-0 flex flex-col items-center justify-between text-center transition overflow-visible focus:outline-none ${
                  !owner ? cornerBg : 'bg-white'
                } ${
                  isRentHit
                    ? 'ring-4 ring-inset ring-rose-500 bg-rose-100/90 z-10'
                    : canTravelHere
                    ? 'ring-2 ring-inset ring-sky-400 hover:bg-sky-100 cursor-pointer'
                    : canFestivalHere
                    ? 'ring-2 ring-inset ring-amber-400 bg-amber-50 hover:bg-amber-100 cursor-pointer'
                    : isSelected
                    ? 'ring-2 ring-inset ring-amber-500 bg-amber-50'
                    : isCurrentStanding
                    ? 'ring-2 ring-inset ring-sky-400/70'
                    : 'hover:brightness-95'
                }`}
              >
                {/* Color Strip */}
                {barColor && (
                  <div
                    className={`absolute ${barPositionClass} flex items-center justify-center gap-0.5`}
                    style={{ backgroundColor: barColor }}
                  >
                    {prop && prop.houses > 0 && (
                      <span className="text-[9px] sm:text-[10px] leading-none drop-shadow">
                        {prop.houses >= 5 ? '🏨' : '🏠'.repeat(prop.houses)}
                      </span>
                    )}
                  </div>
                )}

                {/* Owner corner dot */}
                {owner && (
                  <span
                    className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full border border-white shadow"
                    style={{ backgroundColor: owner.color }}
                  />
                )}

                {/* Festival x2 badge */}
                {isFestival && (
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 px-1 rounded-full bg-amber-400 text-slate-950 font-black text-[8px] shadow border border-white animate-pulse">
                    🎉x2
                  </span>
                )}

                {/* Tile Content (100% upright!) */}
                <div
                  className={`w-full h-full min-w-0 min-h-0 flex flex-col items-center justify-between overflow-hidden ${contentPaddingClass}`}
                >
                  {isCorner ? (
                    <>
                      <span className="text-sm sm:text-lg leading-none shrink-0">
                        {getTileIcon(tile)}
                      </span>
                      <span className="board-tile-name text-[6.5px] sm:text-[9.5px] font-black text-slate-900 leading-[1.03]">
                        {tile.shortName}
                      </span>
                      {tile.subtitle && (
                        <span
                          className={`board-tile-price px-0.5 sm:px-1 py-[1px] sm:py-0.5 rounded-full text-[5px] sm:text-[6.5px] font-extrabold text-white leading-none whitespace-nowrap shrink-0 ${
                            tile.type === 'go'
                              ? 'bg-emerald-600'
                              : tile.type === 'travel'
                              ? 'bg-sky-600'
                              : tile.type === 'go_to_jail'
                              ? 'bg-rose-600'
                              : 'bg-slate-600'
                          }`}
                        >
                          {tile.subtitle}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span
                        className={`board-tile-name font-extrabold text-slate-900 leading-[1.02] break-words ${
                          side === 'left' || side === 'right'
                            ? 'text-[6px] sm:text-[8.5px]'
                            : tile.shortName.length > 10
                            ? 'text-[5.5px] sm:text-[8px]'
                            : 'text-[6.5px] sm:text-[9.5px]'
                        }`}
                      >
                        {tile.shortName}
                      </span>
                      {side === 'left' || side === 'right' ? (
                        <div className="flex items-center justify-center gap-0.5 shrink-0">
                          {tile.type !== 'property' && (
                            <span className="text-[9px] sm:text-xs leading-none">
                              {getTileIcon(tile)}
                            </span>
                          )}
                          {(tile.price || tile.subtitle) && (
                            <span
                              className={`board-tile-price px-0.5 sm:px-1 py-[1px] rounded text-[5.5px] sm:text-[8.5px] font-black leading-none ${
                                prop?.mortgaged
                                  ? 'bg-rose-100 text-rose-700'
                                  : tile.type === 'tax'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-amber-300'
                              }`}
                            >
                              {prop?.mortgaged
                                ? 'Thế chấp'
                                : tile.price
                                ? `${tile.price}M`
                                : tile.subtitle}
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          {tile.type !== 'property' && (
                            <span className="text-[10px] sm:text-sm leading-none shrink-0">
                              {getTileIcon(tile)}
                            </span>
                          )}
                          {(tile.price || tile.subtitle) && (
                            <span
                              className={`board-tile-price px-0.5 sm:px-1 py-[1px] sm:py-0.5 rounded font-black leading-none whitespace-nowrap shrink-0 ${
                                tile.type === 'tax'
                                  ? 'text-[5px] sm:text-[7.5px]'
                                  : 'text-[5.5px] sm:text-[8.5px]'
                              } ${
                                prop?.mortgaged
                                  ? 'bg-rose-100 text-rose-700'
                                  : tile.type === 'tax'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-amber-300'
                              }`}
                            >
                              {prop?.mortgaged
                                ? 'Thế chấp'
                                : tile.price
                                ? `${tile.price}M`
                                : tile.subtitle}
                            </span>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Tile Effects */}
                {tileEffects.map((eff) => (
                  <TileEffectOverlay key={eff.id} effect={eff} side={side} />
                ))}
              </button>
            );
          })}

          {/* Center Park Area */}
          <div
            style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}
            className="board-center-area relative bg-gradient-to-br from-[#C4EB72] to-[#87C43E] p-1.5 sm:p-3 flex flex-col items-center justify-between overflow-hidden"
          >
            {/* Subtle field grid lines */}
            <div
              className="absolute inset-3 border-2 border-white/30 rounded-xl pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)',
                backgroundSize: '20% 20%',
              }}
            />

            {/* Top Center Digital Timer + Fox Logo + Free Parking Pot */}
            <div className="relative z-10 flex flex-col items-center gap-1 sm:gap-1.5 mt-0.5 sm:mt-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <img
                  src="/logo-fox.png"
                  alt="Cáo Tỷ Phú"
                  className="w-7 h-7 sm:w-10 sm:h-10 rounded-full shadow-md shrink-0"
                />
                <div className="board-center-timer px-2.5 py-0.5 sm:px-4 sm:py-1 rounded-lg sm:rounded-xl bg-slate-900 border-2 border-slate-600 text-center shadow-lg">
                  <div className="text-[7px] sm:text-[9px] font-bold text-amber-300 uppercase tracking-wider">
                    {secondsLeft !== null ? 'Cáo Tỷ Phú • Lượt' : 'Cáo Tỷ Phú'}
                  </div>
                  <div className="board-center-timer-val text-xs sm:text-xl font-black text-white tabular-nums leading-none">
                    {secondsLeft !== null
                      ? `00:${String(secondsLeft).padStart(2, '0')}`
                      : 'VIỆT NAM'}
                  </div>
                </div>
              </div>

              <div className="board-center-pot px-2 sm:px-3 py-0.5 rounded-full bg-white/95 border border-amber-400 text-slate-900 text-[9px] sm:text-[11px] font-extrabold shadow">
                🧋 Quỹ Trà Đá: <span className="text-amber-600">{room.freeParkingPot}M</span>
              </div>
            </div>

            {/* Middle Row: Cơ Hội | Dice Tray | Khí Vận */}
            <div className="board-center-scale relative z-10 w-full flex items-center justify-around gap-1 sm:gap-2 px-1 sm:px-2 scale-[0.76] sm:scale-100 origin-center">
              <div className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl bg-gradient-to-b from-orange-400 to-orange-600 border-2 border-amber-200 shadow-lg flex flex-col items-center justify-center text-white -rotate-6">
                <span className="text-base sm:text-lg leading-none">🎡</span>
                <span className="text-[9px] sm:text-[10px] font-black mt-0.5">CƠ HỘI</span>
              </div>

              <div className="flex flex-col items-center gap-2 overflow-visible">
                <div
                  className={`px-4 py-2.5 rounded-2xl border-4 shadow-xl flex items-center gap-4 overflow-visible transition-colors ${
                    room.lastDice?.isDouble
                      ? 'bg-amber-400/90 border-amber-100'
                      : 'bg-sky-500/90 border-white'
                  }`}
                >
                  <Die3D
                    value={room.lastDice?.d1 ?? 1}
                    rollSeq={room.lastDice?.rollSeq ?? 0}
                    dieIndex={0}
                    rolling={diceRolling}
                    isDouble={Boolean(room.lastDice?.isDouble)}
                  />
                  {room.diceCount === 2 && (
                    <Die3D
                      value={room.lastDice?.d2 ?? 6}
                      rollSeq={room.lastDice?.rollSeq ?? 0}
                      dieIndex={1}
                      rolling={diceRolling}
                      isDouble={Boolean(room.lastDice?.isDouble)}
                    />
                  )}
                </div>
                {room.lastDice && (
                  <div className="px-2.5 py-0.5 rounded-full bg-white/95 border border-sky-400 text-[10px] sm:text-xs font-extrabold text-slate-900 shadow">
                    {room.diceCount === 1 || room.lastDice.d2 === 0
                      ? `🎲 ${room.lastDice.d1} bước`
                      : `🎲 ${room.lastDice.d1} + ${room.lastDice.d2} = ${
                          room.lastDice.d1 + room.lastDice.d2
                        } bước${room.lastDice.isDouble ? ' (ĐÔI!)' : ''}`}
                  </div>
                )}
              </div>

              <div className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl bg-gradient-to-b from-sky-500 to-blue-700 border-2 border-sky-200 shadow-lg flex flex-col items-center justify-center text-white rotate-6">
                <span className="text-base sm:text-lg leading-none">🎁</span>
                <span className="text-[9px] sm:text-[10px] font-black mt-0.5">KHÍ VẬN</span>
              </div>
            </div>

            {rentBanner ? (
              <div className="relative z-10 animate-float-money px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 border-2 border-amber-300 shadow-2xl text-white text-center mb-1 max-w-[95%]">
                <div className="text-[11px] sm:text-xs font-black leading-tight">
                  💸 {rentBanner.payerName} đạp trúng <span className="text-amber-200">{rentBanner.tileName}</span>!
                </div>
                <div className="text-[10px] sm:text-[11px] font-extrabold leading-tight mt-0.5">
                  <span className="text-amber-300 font-black">-{rentBanner.amount}M</span>
                  <span className="mx-1.5 opacity-80">➔</span>
                  <span className="text-emerald-200">{rentBanner.ownerName} +{rentBanner.amount}M</span>
                  {rentBanner.isFestival && (
                    <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-amber-300 text-slate-950 text-[9px] font-black">
                      🎉 x2
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="board-center-hint relative z-10 text-[7.5px] sm:text-[10px] font-extrabold text-emerald-950/60 tracking-wider uppercase mb-0.5 sm:mb-1 text-center leading-tight">
                ★ Bấm ô xem chi tiết • Đạp đất mình để nâng nhà ★
              </div>
            )}
          </div>

          {/* Animated Hopping 2D Tokens */}
          {activePlayers.map((player) => {
            const sameTile = activePlayers.filter((p) => p.position === player.position);
            const slotIndex = sameTile.findIndex((p) => p.id === player.id);
            return (
              <AnimatedToken2D
                key={player.id}
                player={player}
                isCurrentTurn={player.id === currentPlayer?.id}
                slotIndex={slotIndex}
                slotCount={sameTile.length}
                reaction={reactionsByPlayer[player.id]}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
