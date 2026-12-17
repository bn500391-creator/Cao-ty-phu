import {
  BOARD_TILES,
  COLOR_GROUP_TILES,
  STATION_TILE_IDS,
  UTILITY_TILE_IDS,
} from './boardData.js';
import { BoardTile, ColorGroup, Player, PropertyState } from './types.js';

export function getMortgageValue(price: number): number {
  return Math.floor(price / 2);
}

export function getUnmortgageCost(price: number): number {
  return Math.ceil((price / 2) * 1.1);
}

export function ownsFullColorGroup(
  playerId: string,
  colorGroup: ColorGroup,
  properties: Record<number, PropertyState>
): boolean {
  const groupIds = COLOR_GROUP_TILES[colorGroup];
  return groupIds.every((id) => properties[id]?.ownerId === playerId);
}

export function groupHasAnyMortgaged(
  colorGroup: ColorGroup,
  properties: Record<number, PropertyState>
): boolean {
  return COLOR_GROUP_TILES[colorGroup].some((id) => properties[id]?.mortgaged);
}

export function groupHasAnyHouses(
  colorGroup: ColorGroup,
  properties: Record<number, PropertyState>
): boolean {
  return COLOR_GROUP_TILES[colorGroup].some((id) => (properties[id]?.houses ?? 0) > 0);
}

export function getMaxHouseLevelForLap(playerLaps: number): number {
  return Math.min(5, Math.max(0, playerLaps - 1));
}

export function canBuildHouse(
  playerId: string,
  playerMoney: number,
  playerLaps: number,
  tileId: number,
  properties: Record<number, PropertyState>,
  playerPosition?: number
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileId];
  if (!tile || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost) {
    return { ok: false, reason: 'Ô này không thể xây nhà.' };
  }
  const prop = properties[tileId];
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Bạn không sở hữu ô đất này.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Đất đang thế chấp, không thể xây.' };
  }
  if (playerPosition !== undefined && playerPosition !== tileId) {
    return {
      ok: false,
      reason: 'Chỉ được xây/nâng cấp khi nhân vật đạp lên chính ô đất này!',
    };
  }
  if (playerLaps < 2) {
    return {
      ok: false,
      reason: 'Hết V1 mở mua đất — qua Khởi Hành thêm (hết V2) mới xây được Nhà cấp 1!',
    };
  }
  if (prop.houses >= 5) {
    return { ok: false, reason: 'Đã đạt tối đa (Khách sạn).' };
  }
  const maxHouse = getMaxHouseLevelForLap(playerLaps);
  const nextHouse = prop.houses + 1;
  if (nextHouse > maxHouse) {
    const neededLap = nextHouse + 1;
    const nextLabel = nextHouse === 5 ? 'Khách sạn' : `Nhà cấp ${nextHouse}`;
    return {
      ok: false,
      reason: `Cần qua Khởi Hành đủ ${neededLap} lần (Hết V${neededLap}) mới nâng được ${nextLabel}!`,
    };
  }
  if ((prop.lastBuiltLap ?? 0) >= playerLaps) {
    return {
      ok: false,
      reason: 'Mỗi vòng chỉ nâng tối đa 1 cấp cho ô này! Qua Khởi Hành để nâng tiếp.',
    };
  }
  if (playerMoney < tile.houseCost) {
    return { ok: false, reason: `Không đủ tiền (cần ${tile.houseCost}M).` };
  }
  return { ok: true };
}

export function canSellHouse(
  playerId: string,
  tileId: number,
  properties: Record<number, PropertyState>
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileId];
  if (!tile || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost) {
    return { ok: false, reason: 'Không có nhà để bán.' };
  }
  const prop = properties[tileId];
  if (!prop || prop.ownerId !== playerId || prop.houses <= 0) {
    return { ok: false, reason: 'Ô này chưa có nhà.' };
  }
  return { ok: true };
}

export function canMortgage(
  playerId: string,
  tileId: number,
  properties: Record<number, PropertyState>
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileId];
  const prop = properties[tileId];
  if (!tile || !prop || prop.ownerId !== playerId || !tile.price) {
    return { ok: false, reason: 'Không thể thế chấp ô này.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Ô này đã thế chấp rồi.' };
  }
  if (tile.colorGroup && groupHasAnyHouses(tile.colorGroup, properties)) {
    return { ok: false, reason: 'Hãy bán hết nhà trong cụm màu trước khi thế chấp.' };
  }
  return { ok: true };
}

export function canUnmortgage(
  playerId: string,
  playerMoney: number,
  tileId: number,
  properties: Record<number, PropertyState>
): { ok: boolean; reason?: string } {
  const tile = BOARD_TILES[tileId];
  const prop = properties[tileId];
  if (!tile || !prop || prop.ownerId !== playerId || !tile.price) {
    return { ok: false, reason: 'Không thể chuộc ô này.' };
  }
  if (!prop.mortgaged) {
    return { ok: false, reason: 'Ô này chưa thế chấp.' };
  }
  const cost = getUnmortgageCost(tile.price);
  if (playerMoney < cost) {
    return { ok: false, reason: `Cần ${cost}M để chuộc lại.` };
  }
  return { ok: true };
}

export function calculateRent(
  tile: BoardTile,
  prop: PropertyState,
  properties: Record<number, PropertyState>,
  diceSum: number,
  festivalTileId: number | null = null
): number {
  if (!prop.ownerId || prop.mortgaged) return 0;

  let rent = 0;

  if (tile.type === 'property' && tile.rents) {
    if (prop.houses > 0) {
      rent = tile.rents[Math.min(prop.houses, 5)];
    } else {
      const base = tile.rents[0];
      rent =
        tile.colorGroup && ownsFullColorGroup(prop.ownerId, tile.colorGroup, properties)
          ? base * 2
          : base;
    }
  } else if (tile.type === 'station') {
    const ownedCount = STATION_TILE_IDS.filter(
      (id) => properties[id]?.ownerId === prop.ownerId && !properties[id]?.mortgaged
    ).length;
    rent = ownedCount > 0 ? 25 * Math.pow(2, ownedCount - 1) : 0;
  } else if (tile.type === 'utility') {
    const ownedCount = UTILITY_TILE_IDS.filter(
      (id) => properties[id]?.ownerId === prop.ownerId && !properties[id]?.mortgaged
    ).length;
    if (ownedCount >= 2) rent = diceSum * 10;
    else if (ownedCount === 1) rent = diceSum * 4;
  }

  if (festivalTileId !== null && festivalTileId === tile.id) {
    rent *= 2;
  }

  return rent;
}

export function getBuyoutCost(tile: BoardTile, prop: PropertyState): number {
  const baseValue = (tile.price ?? 0) + prop.houses * (tile.houseCost ?? 0);
  return Math.ceil((baseValue * 1.5) / 10) * 10;
}

export function countCompletedMonopolies(
  playerId: string,
  properties: Record<number, PropertyState>
): number {
  let count = 0;
  for (const group of Object.keys(COLOR_GROUP_TILES) as ColorGroup[]) {
    if (ownsFullColorGroup(playerId, group, properties)) {
      count += 1;
    }
  }
  return count;
}

export function countOwnedStations(
  playerId: string,
  properties: Record<number, PropertyState>
): number {
  return STATION_TILE_IDS.filter((id) => properties[id]?.ownerId === playerId).length;
}

export function countTeamMonopolies(
  team: 1 | 2,
  players: Player[],
  properties: Record<number, PropertyState>
): number {
  const teamIds = new Set(players.filter((p) => p.team === team).map((p) => p.id));
  let count = 0;
  for (const group of Object.keys(COLOR_GROUP_TILES) as ColorGroup[]) {
    const groupIds = COLOR_GROUP_TILES[group];
    if (groupIds.every((id) => properties[id]?.ownerId && teamIds.has(properties[id].ownerId!))) {
      count += 1;
    }
  }
  return count;
}

export function countTeamStations(
  team: 1 | 2,
  players: Player[],
  properties: Record<number, PropertyState>
): number {
  const teamIds = new Set(players.filter((p) => p.team === team).map((p) => p.id));
  return STATION_TILE_IDS.filter(
    (id) => properties[id]?.ownerId && teamIds.has(properties[id].ownerId!)
  ).length;
}
