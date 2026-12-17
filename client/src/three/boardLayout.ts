export const TILE_WIDTH = 1.6;
export const TILE_DEPTH = 2.6;
export const BOARD_HALF = 9.8; // 9 * 1.6 + 2 * 2.6 = 19.6 -> half = 9.8
export const EDGE_CENTER = 8.5; // 9.8 - 2.6 / 2

export interface TileTransform {
  id: number;
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  isCorner: boolean;
}

export function getTileTransform(id: number): TileTransform {
  if (id === 0) {
    return {
      id,
      x: EDGE_CENTER,
      z: EDGE_CENTER,
      rotY: 0,
      width: TILE_DEPTH,
      depth: TILE_DEPTH,
      isCorner: true,
    };
  }
  if (id > 0 && id < 10) {
    return {
      id,
      x: 6.4 - (id - 1) * TILE_WIDTH,
      z: EDGE_CENTER,
      rotY: 0,
      width: TILE_WIDTH,
      depth: TILE_DEPTH,
      isCorner: false,
    };
  }
  if (id === 10) {
    return {
      id,
      x: -EDGE_CENTER,
      z: EDGE_CENTER,
      rotY: -Math.PI / 2,
      width: TILE_DEPTH,
      depth: TILE_DEPTH,
      isCorner: true,
    };
  }
  if (id > 10 && id < 20) {
    return {
      id,
      x: -EDGE_CENTER,
      z: 6.4 - (id - 11) * TILE_WIDTH,
      rotY: -Math.PI / 2,
      width: TILE_WIDTH,
      depth: TILE_DEPTH,
      isCorner: false,
    };
  }
  if (id === 20) {
    return {
      id,
      x: -EDGE_CENTER,
      z: -EDGE_CENTER,
      rotY: Math.PI,
      width: TILE_DEPTH,
      depth: TILE_DEPTH,
      isCorner: true,
    };
  }
  if (id > 20 && id < 30) {
    return {
      id,
      x: -6.4 + (id - 21) * TILE_WIDTH,
      z: -EDGE_CENTER,
      rotY: Math.PI,
      width: TILE_WIDTH,
      depth: TILE_DEPTH,
      isCorner: false,
    };
  }
  if (id === 30) {
    return {
      id,
      x: EDGE_CENTER,
      z: -EDGE_CENTER,
      rotY: Math.PI / 2,
      width: TILE_DEPTH,
      depth: TILE_DEPTH,
      isCorner: true,
    };
  }
  return {
    id,
    x: EDGE_CENTER,
    z: -6.4 + (id - 31) * TILE_WIDTH,
    rotY: Math.PI / 2,
    width: TILE_WIDTH,
    depth: TILE_DEPTH,
    isCorner: false,
  };
}

export const ALL_TILE_TRANSFORMS: TileTransform[] = Array.from({ length: 40 }, (_, i) =>
  getTileTransform(i)
);

/** Compute world XZ for a player token on tileId, spreading co-located players neatly */
export function getTokenWorldPos(
  tileId: number,
  slotIndex: number,
  slotCount: number
): [number, number] {
  const t = getTileTransform(tileId);
  const spread = slotCount <= 1 ? 0 : 0.38;
  const angle = (slotIndex / Math.max(1, slotCount)) * Math.PI * 2 + Math.PI / 4;
  const localX = slotCount <= 1 ? 0 : Math.cos(angle) * spread;
  const localZ = (t.isCorner ? 0 : 0.22) + (slotCount <= 1 ? 0 : Math.sin(angle) * spread);

  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const worldX = t.x + localX * cos + localZ * sin;
  const worldZ = t.z - localX * sin + localZ * cos;
  return [worldX, worldZ];
}

/** Transform a local (x, z) point inside a tile into world (x, z) */
export function localToWorldTile(tileId: number, localX: number, localZ: number): [number, number] {
  const t = getTileTransform(tileId);
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  return [t.x + localX * cos + localZ * sin, t.z - localX * sin + localZ * cos];
}
