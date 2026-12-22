import { FastGrid, makeLECCalculator, makeSnowflakeCalculator } from "./calculator";
import { makeRandomizer, seedgen, type RandomizerSettings } from "./randomizer";

interface SimulationTracker {
	completed: number;
	cancelled: false | "reset" | "cancelled";
	// typescript doesn't like just using number here
	progressHandle?: ReturnType<typeof setInterval>;
	startTime: number | null;
}

export interface SimulationMessageResult {
	kind: "result";
	total: number;
	sizes: Map<number, number>;
	snowflakes: Map<number, number>;
	combined: Map<number, Map<number, number>>; // snowflakes then sizes
	smallest: [number, string];
	largest: [number, string];
}

async function runSimulation(
	settings: SimulationMessageSettings,
	tracker: SimulationTracker,
): Promise<Omit<SimulationMessageResult, "kind">> {
	const grid = new FastGrid(settings.rows, settings.columns);
	const randomizer = makeRandomizer(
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
		sizes: new Map(),
		snowflakes: new Map(),
		combined: new Map(),
		smallest: [settings.rows * settings.columns, ""],
		largest: [0, ""],
	};
	tracker.completed = 0;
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
				result.snowflakes.set(snowflakes, (result.snowflakes.get(snowflakes) ?? 0) + 1);
				const size = sizeCalc(grid);
				result.sizes.set(size, (result.sizes.get(size) ?? 0) + 1);
				if (size < result.smallest[0]) {
					result.smallest[0] = size;
					randomizer(grid, seed);
					result.smallest[1] = grid.getCode();
				}
				if (size > result.largest[0]) {
					result.largest[0] = size;
					randomizer(grid, seed);
					result.largest[1] = grid.getCode();
				}
				tracker.completed++;
				if (tracker.cancelled || tracker.completed >= settings.count) {
					result.total = tracker.completed;
					res(result);
					return;
				} else if (new Date().getTime() - lastUpdate >= 50) {
					lastUpdate = new Date().getTime();
					channel.port2.postMessage("");
					break;
				}
			}
		};
		channel.port1.onmessage = runBatch;
		tracker.startTime = new Date().getTime();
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
		clearInterval(currentSimulation.progressHandle);
	}
}

onmessage = async (event: MessageEvent<SimulationMessage>) => {
	if (event.data.kind === "cancel") {
		cancelSimulation(false);
	} else if (event.data.kind === "settings") {
		cancelSimulation(true);
		const tracker: SimulationTracker = { completed: 0, cancelled: false, startTime: null };
		tracker.progressHandle = setInterval(() => {
			let speed;
			if (tracker.startTime !== null) {
				const curTime = new Date().getTime();
				speed = (tracker.completed / (curTime - tracker.startTime)) * 1000;
			}
			postMessage({
				kind: "progress",
				completed: tracker.completed,
				total: (event.data as SimulationMessageSettings).count,
				speed,
			});
		}, 20);
		currentSimulation = tracker;
		let result = await runSimulation(event.data, tracker);
		if (!tracker.cancelled || tracker.cancelled === "cancelled") {
			if (!tracker.cancelled) {
				clearInterval(tracker.progressHandle);
				currentSimulation = null;
			}
			postMessage({
				kind: "result",
				...result,
			});
		}
	}
};
