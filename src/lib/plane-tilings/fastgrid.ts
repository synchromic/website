import { Tile, type Grid } from "./tiling.svelte";

export function tileId(tile: Tile) {
  return (tile.r << 8) + tile.c;
}

export function rawGrid(rows: number) {
  return [...new Array(rows << 8)].map((_) => false);
}

// mainly a wrapper so that it can be used for generics
// use a raw boolean[] wherever possible
export class FastGrid implements Grid {
  grid: boolean[];

  constructor(grid: boolean[]) {
    this.grid = grid;
  }

  get(tile: Tile) {
    return this.grid[tileId(tile)];
  }

  set(tile: Tile, value: boolean) {
    this.grid[tileId(tile)] = value;
  }
}
