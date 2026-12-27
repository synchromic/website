import { PlaneTiling, Tile } from "./tiling.svelte";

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
): (grid: boolean[]) => number {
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
				grid[offsets[i]] &&
				grid[offsets[i + 1]] &&
				grid[offsets[i + 2]] &&
				grid[offsets[i + 3]] &&
				grid[offsets[i + 4]] &&
				grid[offsets[i + 5]]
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
): (grid: boolean[]) => number {
	const tempTiling = new PlaneTiling(columns, rows);
	// precompute adjacent tiles
	if (rows >= 256) throw new Error("Precomputer requires small row count");
	let tileId = (tile: Tile) => (tile.r << 8) + tile.c;
	const searchedTiles: number[] = [];
	const adjTileMap: number[] = [...new Array((rows << 8) * 5)].map((_) => -1);
	const rowLimit = symmetric ? rows / 2 : rows;
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			let tile = tempTiling.tile(r, c, false);
			if (tile === null) continue;
			if (r < rowLimit) searchedTiles.push(tileId(tile));
			const adjTiles = tempTiling.adjacentTiles(tile).map(tileId);
			for (let i = 0; i < adjTiles.length; i++) {
				adjTileMap[tileId(tile) * 5 + i] = adjTiles[i];
			}
		}
	}
	const stack: number[] = [...new Array(rows * columns)];

	return (grid) => {
		let size = 0,
			maxSize = 0,
			top = 0;
		for (let i = 0; i < searchedTiles.length; i++) {
			const curTile = searchedTiles[i];
			if (grid[curTile]) continue;
			size = 0;
			grid[curTile] = true;
			stack[top++] = curTile;
			while (top > 0) {
				size++;
				for (let j = stack[--top] * 5; adjTileMap[j] >= 0; j++) {
					const adj = adjTileMap[j];
					if (grid[adj]) continue;
					grid[adj] = true;
					stack[top++] = adj;
				}
			}
			if (size > maxSize) maxSize = size;
		}
		return maxSize;
	};
}
