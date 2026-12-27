import { Tile, type Grid } from "./tiling.svelte";

export function tileId(tile: Tile) {
  return (tile.r << 8) + tile.c;
}

export function rawGrid(rows: number) {
  return new Uint8Array(rows << 8);
}

// mainly a wrapper so that it can be used for generics
// use a raw boolean[] wherever possible
export class FastGrid implements Grid {
  grid: boolean[];

  constructor(grid: Uint8Array) {
    this.grid = grid.values().map(x => x === 1).toArray();
  }

  get(tile: Tile) {
    return this.grid[tileId(tile)];
  }

  set(tile: Tile, value: boolean) {
    this.grid[tileId(tile)] = value;
  }
}
