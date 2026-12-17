import { Building2, Lock, Unlock, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_HEX, COLOR_GROUP_LABEL } from '../../../shared/boardData';
import {
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getMaxHouseLevelForLap,
  getMortgageValue,
  getUnmortgageCost,
} from '../../../shared/rules';
import { useGameStore } from '../store/useGameStore';

export function TileInspector() {
  const {
    room,
    myPlayerId,
    selectedTileId,
    setSelectedTileId,
    sellHouse,
    mortgageProperty,
    unmortgageProperty,
  } = useGameStore();

  if (!room || selectedTileId === null) return null;
  const tile = BOARD_TILES[selectedTileId];
  if (!tile) return null;

  const prop = room.properties[tile.id];
  const owner = prop?.ownerId ? room.players.find((p) => p.id === prop.ownerId) : null;
  const currentPlayer = room.players[room.currentTurnIndex];
  const isMyTurn = currentPlayer?.id === myPlayerId;
  const isOwner = owner?.id === myPlayerId;

  const me = room.players.find((p) => p.id === myPlayerId);
  const nextHouseLevel = prop ? prop.houses + 1 : 1;
  const maxAllowedByLap = me ? getMaxHouseLevelForLap(me.lapsCompleted) : 0;
  const sellCheck = isMyTurn && isOwner
    ? canSellHouse(myPlayerId!, tile.id, room.properties)
    : { ok: false };
  const mortgageCheck = isMyTurn && isOwner
    ? canMortgage(myPlayerId!, tile.id, room.properties)
    : { ok: false };
  const unmortgageCheck = isMyTurn && isOwner
    ? canUnmortgage(myPlayerId!, currentPlayer.money, tile.id, room.properties)
    : { ok: false };

  return (
    <div className="hud-popover-center fixed top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-16 z-40 w-[88vw] max-w-72 bg-white/95 backdrop-blur-xl border-2 border-sky-200 rounded-2xl shadow-2xl overflow-hidden text-sm text-slate-900">
      {tile.colorGroup && (
        <div
          className="h-3 w-full"
          style={{ backgroundColor: COLOR_GROUP_HEX[tile.colorGroup] }}
        />
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {tile.colorGroup ? COLOR_GROUP_LABEL[tile.colorGroup] : tile.subtitle || tile.type}
            </div>
            <h3 className="text-base font-black text-slate-900 leading-tight">{tile.name}</h3>
          </div>
          <button
            onClick={() => setSelectedTileId(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tile.price && (
          <div className="mt-3 flex items-center justify-between text-xs bg-slate-100 px-3 py-2 rounded-xl">
            <span className="text-slate-500 font-semibold">Giá mua đất</span>
            <span className="font-black text-sky-700">{tile.price}M</span>
          </div>
        )}

        {room.festivalTileId === tile.id && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 text-xs font-extrabold text-center">
            🎉 Đang có Lễ Hội: Tiền thuê x2!
          </div>
        )}

        {prop && (
          <div className="mt-2 flex items-center justify-between text-xs bg-slate-100 px-3 py-2 rounded-xl">
            <span className="text-slate-500 font-semibold">Chủ sở hữu</span>
            {owner ? (
              <span className="font-extrabold flex items-center gap-1.5" style={{ color: owner.color }}>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: owner.color }}
                />
                {owner.name}
                {prop.mortgaged && <span className="text-rose-600">(Thế chấp)</span>}
              </span>
            ) : (
              <span className="text-emerald-600 font-extrabold">Chưa có chủ</span>
            )}
          </div>
        )}

        {tile.type === 'property' && tile.rents && (
          <div className="mt-3 space-y-1 text-xs border-t border-slate-200 pt-2.5">
            <div className="flex justify-between text-slate-700">
              <span>Tiền thuê đất trống</span>
              <span className="font-bold">{tile.rents[0]}M (x2 đủ bộ)</span>
            </div>
            {[1, 2, 3, 4].map((h) => (
              <div
                key={h}
                className={`flex justify-between ${
                  prop?.houses === h ? 'text-emerald-600 font-extrabold' : 'text-slate-500'
                }`}
              >
                <span>{h} Nhà</span>
                <span>{tile.rents![h]}M</span>
              </div>
            ))}
            <div
              className={`flex justify-between ${
                prop?.houses === 5 ? 'text-rose-600 font-extrabold' : 'text-slate-500'
              }`}
            >
              <span>Khách sạn</span>
              <span>{tile.rents[5]}M</span>
            </div>
            {tile.houseCost && (
              <div className="flex justify-between text-sky-700 pt-1 border-t border-slate-200">
                <span>Giá xây 1 nhà</span>
                <span className="font-extrabold">{tile.houseCost}M</span>
              </div>
            )}
          </div>
        )}

        {tile.type === 'station' && (
          <div className="mt-3 space-y-1 text-xs text-slate-600 border-t border-slate-200 pt-2.5">
            <div className="flex justify-between"><span>1 Bến/Sân bay</span><b>25M</b></div>
            <div className="flex justify-between"><span>2 Bến/Sân bay</span><b>50M</b></div>
            <div className="flex justify-between"><span>3 Bến/Sân bay</span><b>100M</b></div>
            <div className="flex justify-between"><span>4 Bến/Sân bay</span><b>200M</b></div>
          </div>
        )}

        {tile.type === 'utility' && (
          <div className="mt-3 text-xs text-slate-600 border-t border-slate-200 pt-2.5 space-y-1">
            <div>• Có 1 tiện ích: <b>4 × Tổng xúc xắc</b></div>
            <div>• Có đủ 2 tiện ích: <b>10 × Tổng xúc xắc</b></div>
          </div>
        )}

        {/* Owner Quick Actions */}
        {isOwner && isMyTurn && room.phase !== 'awaiting_buy' && (
          <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-2 gap-2">
            {tile.type === 'property' && (
              <>
                <div className="col-span-2 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800 text-center">
                  {prop && prop.houses >= 5
                    ? '🏨 Đã đạt tối đa Khách sạn'
                    : nextHouseLevel > maxAllowedByLap
                    ? `🔒 Đạp lên ô này từ Hết V${nextHouseLevel + 1} để xây ${
                        nextHouseLevel === 5 ? 'Khách sạn' : `Nhà cấp ${nextHouseLevel}`
                      }`
                    : `🏠 Đạp lên chính ô này để mở bảng nâng ${
                        nextHouseLevel === 5 ? 'Khách sạn' : `Nhà cấp ${nextHouseLevel}`
                      }`}
                </div>
                <button
                  disabled={!sellCheck.ok}
                  onClick={() => sellHouse(tile.id)}
                  className="col-span-2 flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-extrabold disabled:opacity-35"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Bán nhà
                </button>
              </>
            )}

            {!prop?.mortgaged ? (
              <button
                disabled={!mortgageCheck.ok}
                onClick={() => mortgageProperty(tile.id)}
                className="col-span-2 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold disabled:opacity-35"
              >
                <Lock className="w-3.5 h-3.5" />
                Thế chấp (+{getMortgageValue(tile.price ?? 0)}M)
              </button>
            ) : (
              <button
                disabled={!unmortgageCheck.ok || room.phase === 'awaiting_debt'}
                onClick={() => unmortgageProperty(tile.id)}
                className="col-span-2 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold disabled:opacity-35"
              >
                <Unlock className="w-3.5 h-3.5" />
                Chuộc lại (-{getUnmortgageCost(tile.price ?? 0)}M)
              </button>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
