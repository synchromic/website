import { makeLECCalculator, makeSnowflakeCalculator } from "./calculator";
import { FastGrid, rawGrid } from "./fastgrid";
import { makeFastRandomizer, seedgen, type RandomizerSettings } from "./randomizer";
import { getCode } from "./tiling.svelte";

interface SimulationTracker {
	cancelled: false | "reset" | "cancelled";
}

export interface SimulationMessageResult {
	kind: "result";
	total: number;
	// maps are indexed by (size<<20)+snowflakes
	counts: Map<number, number>;
	examples: Map<number, string>;
}

async function runSimulation(
	settings: SimulationMessageSettings,
	tracker: SimulationTracker,
): Promise<Omit<SimulationMessageResult, "kind">> {
	const grid = rawGrid(settings.rows);
	const randomizer = makeFastRandomizer(
		{
			columns: settings.columns,
			rows: settings.rows,
			symmetric: settings.symmetric,
		},
		settings.randomizer,
	);
	const snowCalc = makeSnowflakeCalculator(settings.rows, settings.columns);
	const sizeCalc = makeLECCalculator(settings.rows, settings.columns, settings.symmetric);
	const result: SimulationMessageResult = {
		kind: "result",
		total: 0,
		counts: new Map(),
		examples: new Map(),
	};
	let completed = 0;
	let startTime: number;
	// in order for the progress bar interval to work, we need to yield to the scheduler sometimes
	// MessageChannel is a better way to do this than setTimeout
	// scheduler.yield looks nice but isn't supported on safari yet
	const channel = new MessageChannel();
	return new Promise((res, _) => {
		let lastUpdate = new Date().getTime();
		const runBatch = () => {
			while (true) {
				let seed = seedgen();
				randomizer(grid, seed);
				const snowflakes = snowCalc(grid);
				const size = sizeCalc(grid);
				const ind = (size << 20) + snowflakes;
				const oldCount = result.counts.get(ind);
				if (oldCount !== undefined) {
					result.counts.set(ind, oldCount + 1);
				} else {
					result.counts.set(ind, 1);
					// recompute grid using same seed since sizeCalc destroyed it
					randomizer(grid, seed);
					result.examples.set(ind, getCode(settings.rows, settings.columns, new FastGrid(grid)));
				}
				completed++;
				if (tracker.cancelled || completed >= settings.count) {
					result.total = completed;
					res(result);
					return;
				}
				const curTime = new Date().getTime();
				if (curTime - lastUpdate >= 50) {
					lastUpdate = curTime;
					let speed = (completed / (curTime - startTime)) * 1000;
					postMessage({
						kind: "progress",
						completed,
						total: settings.count,
						speed,
					});
					channel.port2.postMessage("");
					break;
				}
			}
		};
		channel.port1.onmessage = runBatch;
		startTime = new Date().getTime();
		runBatch();
	});
}

export interface SimulationMessageSettings {
	kind: "settings";
	count: number;
	columns: number;
	rows: number;
	symmetric: boolean;
	randomizer: RandomizerSettings;
	tileCounts: { filled: number; empty: number; total: number };
}

export interface SimulationMessageCancel {
	kind: "cancel";
}

interface SimulationMessageProgress {
	kind: "progress";
	completed: number;
	total: number;
	speed?: number;
}

export type SimulationMessage =
	| SimulationMessageSettings
	| SimulationMessageCancel
	| SimulationMessageProgress
	| SimulationMessageResult;

let currentSimulation: SimulationTracker | null = null;

function cancelSimulation(reset: boolean) {
	if (currentSimulation !== null) {
		currentSimulation.cancelled = reset ? "reset" : "cancelled";
	}
}

onmessage = async (event: MessageEvent<SimulationMessage>) => {
	if (event.data.kind === "cancel") {
		cancelSimulation(false);
	} else if (event.data.kind === "settings") {
		cancelSimulation(true);
		const tracker: SimulationTracker = { cancelled: false };
		currentSimulation = tracker;
		let result = await runSimulation(event.data, tracker);
		if (!tracker.cancelled || tracker.cancelled === "cancelled") {
			if (!tracker.cancelled) {
				currentSimulation = null;
			}
			postMessage({
				kind: "result",
				...result,
			});
		}
	}
};
