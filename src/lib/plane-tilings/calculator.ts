import { genericGetCode, PlaneTiling, Tile } from "./tiling.svelte";

export class FastGrid {
	grid: boolean[][];

	// i give up following columns,rows convention its a stupid mistake
	constructor(rows: number, columns: number) {
		this.grid = [];
		for (let r = 0; r < rows; r++) {
			this.grid.push([]);
			for (let c = 0; c < columns; c++) {
				this.grid[r].push(false);
			}
		}
	}

	get(tile: Tile) {
		return this.grid[tile.r][tile.c];
	}

	set(tile: Tile, value: boolean) {
		this.grid[tile.r][tile.c] = value;
	}

	getCode() {
		const rows = this.grid.length,
			columns = this.grid[0].length;
		return genericGetCode(rows, columns, (r, c) => {
			const tile = Tile.compute(rows, columns, r, c, false);
			if (tile === null) return null;
			return this.get(tile);
		});
	}
}

export class FasterGrid {
	rows: number;
	columns: number;
	grid: boolean[];

	static tileId(tile: Tile) {
		return (tile.r << 8) + tile.c;
	}

	constructor(rows: number, columns: number) {
		if (columns >= 1 << 8) throw new Error("FasterGrid requires a smaller column count");
		this.rows = rows;
		this.columns = columns;
		this.grid = new Array((rows << 8) + columns).map((_) => false);
	}

	get(tile: Tile) {
		return this.grid[FasterGrid.tileId(tile)];
	}

	set(tile: Tile, value: boolean) {
		this.grid[FasterGrid.tileId(tile)] = value;
	}

	getCode() {
		return genericGetCode(this.rows, this.columns, (r, c) => {
			const tile = Tile.compute(this.rows, this.columns, r, c, false);
			if (tile === null) return null;
			return this.get(tile);
		});
	}
}

export function snowflakes(tiling: PlaneTiling): number {
	let total = 0;
	for (let r = 0; r < tiling.rows - 3; r++) {
		for (let c = (r * 2) % 4; c < tiling.columns - 2; c += 4) {
			if (
				tiling.grid.get(new Tile(r, c + 1)) &&
				tiling.grid.get(new Tile(r + 1, c)) &&
				tiling.grid.get(new Tile(r + 1, c + 2)) &&
				tiling.grid.get(new Tile(r + 2, c)) &&
				tiling.grid.get(new Tile(r + 2, c + 1)) &&
				tiling.grid.get(new Tile(r + 2, c + 2))
			) {
				total++;
			}
		}
	}
	return total;
}

export function makeSnowflakeCalculator(
	rows: number,
	columns: number,
): (grid: FasterGrid) => number {
	let offsets = [];
	for (let r = 0; r < rows - 3; r++) {
		for (let c = (r * 2) % 4; c < columns - 2; c += 4) {
			let id = (r: number, c: number) => (r << 8) + c;
			offsets.push(
				id(r, c + 1),
				id(r + 1, c),
				id(r + 1, c + 2),
				id(r + 2, c),
				id(r + 2, c + 1),
				id(r + 2, c + 2),
			);
		}
	}

	return (grid) => {
		let total = 0;
		for (let i = 0; i < offsets.length; i += 6) {
			if (
				grid.grid[offsets[i]] &&
				grid.grid[offsets[i + 1]] &&
				grid.grid[offsets[i + 2]] &&
				grid.grid[offsets[i + 3]] &&
				grid.grid[offsets[i + 4]] &&
				grid.grid[offsets[i + 5]]
			)
				total++;
		}
		return total;
	};
}

export function largestEmptyComponent(tiling: PlaneTiling, canMangle: boolean): number {
	let grid = canMangle ? tiling.grid : tiling.grid.copy();
	let size = 0,
		maxSize = 0;
	let dfsQueue: Tile[] = [];
	for (let r = 0; r < tiling.rows; r++) {
		for (let c = 0; c < tiling.columns; c++) {
			let start = tiling.tile(r, c, false);
			if (start === null || grid.get(start)) continue;
			size = 0;
			dfsQueue.push(start);
			while (dfsQueue.length > 0) {
				let tile = dfsQueue.pop()!;
				if (grid.get(tile)) continue;
				grid.set(tile, true);
				size++;
				for (const adj of tiling.adjacentTiles(tile)) {
					if (grid.get(adj)) continue;
					dfsQueue.push(adj);
				}
			}
			if (size > maxSize) maxSize = size;
		}
	}
	return maxSize;
}

// assumes can mangle
export function makeLECCalculator(
	rows: number,
	columns: number,
	symmetric: boolean,
): (grid: FasterGrid) => number {
	const tempTiling = new PlaneTiling(columns, rows);
	// precompute adjacent tiles
	if (rows >= 256) throw new Error("Precomputer requires small row count");
	let tileId = (tile: Tile) => (tile.r << 8) + tile.c;
	const searchedTiles: number[] = [];
	const adjTileMap = new Map<number, number[]>();
	const rowLimit = symmetric ? rows / 2 : rows;
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			let tile = tempTiling.tile(r, c, false);
			if (tile === null) continue;
			if (r < rowLimit) searchedTiles.push(tileId(tile));
			adjTileMap.set(tileId(tile), tempTiling.adjacentTiles(tile).map(tileId));
		}
	}

	return (grid) => {
		let size = 0,
			maxSize = 0;
		let dfsQueue: number[] = [];
		for (let i = 0; i < searchedTiles.length; i++) {
			if (grid.grid[searchedTiles[i]]) continue;
			size = 0;
			grid.grid[searchedTiles[i]] = true;
			dfsQueue.push(searchedTiles[i]);
			while (dfsQueue.length > 0) {
				let tileId = dfsQueue.pop()!;
				size++;
				const adjTiles = adjTileMap.get(tileId)!;
				for (let j = 0; j < adjTiles.length; j++) {
					const adj = adjTiles[j];
					if (grid.grid[adj]) continue;
					grid.grid[adj] = true;
					dfsQueue.push(adj);
				}
			}
			if (size > maxSize) maxSize = size;
		}
		return maxSize;
	};
}
