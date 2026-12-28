import { FastGrid, tileId } from "./fastgrid.ts";
import { Tile, type Grid } from "./tiling.svelte.ts";

type Randomizer<T> = (grid: T, seed: [number, number, number, number]) => void;

// config is for tiling options, settings is for randomizer-specific options
export interface RandomizerConfig {
	columns: number;
	rows: number;
	symmetric: boolean;
}

export type RandomizerSettings =
	| {
			kind: "fixed";
			count: number;
	  }
	| {
			kind: "random";
			p: number;
	  };

// from https://stackoverflow.com/questions/521295/seeding-the-random-number-generator-in-javascript
function sfc32(a: number, b: number, c: number, d: number) {
	return function () {
		a |= 0;
		b |= 0;
		c |= 0;
		d |= 0;
		let t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (c << 21) | (c >>> 11);
		c = (c + t) | 0;
		return (t >>> 0) / 4294967296;
	};
}

export function seedgen(): [number, number, number, number] {
	const seedgen = () => (Math.random() * 2 ** 32) >>> 0;
	return [seedgen(), seedgen(), seedgen(), seedgen()];
}

interface Precomputation<T> {
	randomizedTiles: T[];
	centerTile: T | null;
	symmetricMap: Map<number, T>;
}

function precompute<T>(
	config: RandomizerConfig,
	settings: RandomizerSettings,
	mapper: (tile: Tile) => T,
): Precomputation<T> {
	if (config.rows >= 256) throw new Error("Precomputer requires small row count");

	let randomizedTiles: T[] = [];
	let centerTile: T | null = null;
	const symmetricMap = new Map<number, T>();
	if (!config.symmetric) {
		for (let r = 0; r < config.rows; r++) {
			for (let c = 0; c < config.columns; c++) {
				const tile = Tile.compute(config.rows, config.columns, r, c, false);
				if (tile !== null) {
					randomizedTiles.push(mapper(tile));
				}
			}
		}
	} else {
		// im lazy so stupid solution: check all tiles and see which ones havent been
		// added already
		const seenTiles = new Set<number>();
		for (let r = 0; r < config.rows; r++) {
			for (let c = 0; c < config.columns; c++) {
				// good luck following this
				const tile = Tile.compute(config.rows, config.columns, r, c, false);
				if (tile === null) continue;
				const id = tileId(tile);
				if (seenTiles.has(id)) continue;
				seenTiles.add(id);
				const symmetric = tile.symmetric(config.rows, config.columns);
				// we don't want to randomize this tile if we need to fix it for parity
				if (!(symmetric !== null && settings.kind === "fixed" && tile.equalTo(symmetric))) {
					randomizedTiles.push(mapper(tile));
				}
				if (symmetric === null) continue;
				const symmetricId = tileId(symmetric);
				seenTiles.add(symmetricId);
				if (tile.equalTo(symmetric)) {
					if (centerTile !== null) throw new Error("multiple center tiles found");
					centerTile = mapper(tile);
				}
				// set this even for center tile
				symmetricMap.set(id, mapper(symmetric));
			}
		}
	}

	return { randomizedTiles, centerTile, symmetricMap };
}

export function makeSlowRandomizer(
	config: RandomizerConfig,
	settings: RandomizerSettings,
): Randomizer<Grid> {
	const { randomizedTiles, centerTile, symmetricMap } = precompute(config, settings, (t) => t);

	if (settings.kind === "random") {
		if (!config.symmetric) {
			return (grid, seed) => {
				let rand = sfc32(...seed);
				for (const tile of randomizedTiles) {
					grid.set(tile, rand() < settings.p);
				}
			};
		} else {
			return (grid, seed) => {
				let rand = sfc32(...seed);
				for (const tile of randomizedTiles) {
					const value = rand() < settings.p;
					grid.set(tile, value);
					const symmetric = symmetricMap.get((tile.r << 8) + tile.c)!;
					grid.set(symmetric, value);
				}
			};
		}
	} else {
		if (config.symmetric && centerTile === null && settings.count % 2 === 1) {
			throw new Error("cannot have odd filled tiles in a symmetric grid without a center tile");
		}
		return (grid, seed) => {
			let rand = sfc32(...seed);
			let leftToPick = config.symmetric ? Math.floor(settings.count / 2) : settings.count;
			if (config.symmetric && centerTile !== null) {
				grid.set(centerTile, settings.count % 2 === 1);
			}
			for (let i = 0; i < randomizedTiles.length; i++) {
				const remaining = randomizedTiles.length - i;
				const picked = rand() < leftToPick / remaining;
				const tile = randomizedTiles[i];
				grid.set(tile, picked);
				if (config.symmetric) {
					const tileId = (tile.r << 8) + tile.c;
					const symmetric = symmetricMap.get(tileId)!;
					grid.set(symmetric, picked);
				}
				if (picked) leftToPick--;
			}
		};
	}
}

export function makeFastRandomizer(
	config: RandomizerConfig,
	settings: RandomizerSettings,
): Randomizer<boolean[]> {
	const { randomizedTiles, centerTile, symmetricMap } = precompute(config, settings, (t) =>
		tileId(t),
	);

	// can't be assed to maintain this for anything but the fast path
	if (settings.kind === "random" || !config.symmetric || centerTile === null) {
		console.warn("Settings changed, using slower randomizer");
		const slowRandomizer = makeSlowRandomizer(config, settings);
		return (grid, seed) => {
			slowRandomizer(new FastGrid(grid), seed);
		};
	}

	const symmetricTiles = randomizedTiles.map((tile) => symmetricMap.get(tile) ?? tile);
	const initialLeftToPick = Math.floor(settings.count / 2);
	const centerTileValue = settings.count % 2 === 1;
	return (grid, seed) => {
		// inline sfc32
		let a = seed[0] | 0,
			b = seed[1] | 0,
			c = seed[2] | 0,
			d = seed[3] | 0;
		let leftToPick = initialLeftToPick;
		grid[centerTile] = centerTileValue;
		for (let i = randomizedTiles.length - 1; i >= 0; i--) {
			let t = (((a + b) | 0) + d) | 0;
			d = (d + 1) | 0;
			a = b ^ (b >>> 9);
			b = (c + (c << 3)) | 0;
			c = (c << 21) | (c >>> 11);
			c = (c + t) | 0;
			const picked = (t >>> 0) / 4294967296 < leftToPick / (i + 1);
			grid[randomizedTiles[i]] = picked;
			grid[symmetricTiles[i]] = picked;
			if (picked) leftToPick--;
		}
	};
}
