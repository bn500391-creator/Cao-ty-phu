import { Building2, Lock, Unlock, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_HEX } from '../../../shared/boardData';
import {
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getMortgageValue,
  getUnmortgageCost,
} from '../../../shared/rules';
import { useGameStore } from '../store/useGameStore';

export function PropertyDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    room,
    myPlayerId,
    sellHouse,
    mortgageProperty,
    unmortgageProperty,
    setSelectedTileId,
  } = useGameStore();

  if (!open || !room || !myPlayerId) return null;

  const me = room.players.find((p) => p.id === myPlayerId);
  const currentPlayer = room.players[room.currentTurnIndex];
  const isMyTurn = currentPlayer?.id === myPlayerId && room.phase !== 'awaiting_buy';

  const myTiles = BOARD_TILES.filter((t) => room.properties[t.id]?.ownerId === myPlayerId);

  return (
    <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[82vh] flex flex-col bg-stone-950 border border-amber-200/20 rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-white">Tài sản của bạn ({myTiles.length})</h2>
            <p className="text-xs text-slate-400">
              {isMyTurn
                ? 'Đạp lên chính ô đất của bạn để nâng nhà; tại đây có thể bán nhà hoặc thế chấp.'
                : 'Chỉ thao tác bán/thế chấp trong lượt của bạn.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {myTiles.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              Bạn chưa sở hữu bất động sản nào. Hãy tung xúc xắc và mua đất nhé!
            </div>
          ) : (
            myTiles.map((tile) => {
              const prop = room.properties[tile.id];
              const canSell = isMyTurn && canSellHouse(myPlayerId, tile.id, room.properties).ok;
              const canMort = isMyTurn && canMortgage(myPlayerId, tile.id, room.properties).ok;
              const canUnmort =
                isMyTurn &&
                me &&
                room.phase !== 'awaiting_debt' &&
                canUnmortgage(myPlayerId, me.money, tile.id, room.properties).ok;

              return (
                <div
                  key={tile.id}
                  className="p-3 rounded-2xl bg-slate-800/75 border border-slate-700/70 flex flex-wrap items-center justify-between gap-3"
                >
                  <button
                    onClick={() => {
                      setSelectedTileId(tile.id);
                      onClose();
                    }}
                    className="flex items-center gap-3 text-left"
                  >
                    <div
                      className="w-3.5 h-10 rounded-full shrink-0"
                      style={{
                        backgroundColor: tile.colorGroup
                          ? COLOR_GROUP_HEX[tile.colorGroup]
                          : '#64748B',
                      }}
                    />
                    <div>
                      <div className="font-bold text-sm text-white flex items-center gap-2">
                        {tile.name}
                        {prop.mortgaged && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                            Thế chấp
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {tile.type === 'property'
                          ? prop.houses === 5
                            ? '🏨 1 Khách sạn'
                            : prop.houses > 0
                            ? `🏠 ${prop.houses} Nhà`
                            : 'Đất trống'
                          : tile.subtitle}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {tile.type === 'property' && (
                      <button
                        disabled={!canSell}
                        onClick={() => sellHouse(tile.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold disabled:opacity-30 flex items-center gap-1"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        Bán
                      </button>
                    )}
                    {!prop.mortgaged ? (
                      <button
                        disabled={!canMort}
                        onClick={() => mortgageProperty(tile.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold disabled:opacity-30 flex items-center gap-1"
                      >
                        <Lock className="w-3.5 h-3.5" />+{getMortgageValue(tile.price ?? 0)}M
                      </button>
                    ) : (
                      <button
                        disabled={!canUnmort}
                        onClick={() => unmortgageProperty(tile.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-xs font-bold disabled:opacity-30 flex items-center gap-1"
                      >
                        <Unlock className="w-3.5 h-3.5" />-{getUnmortgageCost(tile.price ?? 0)}M
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
