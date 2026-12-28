<script lang="ts">
	import type { RandomizerSettings } from "./randomizer";
	import type { PlaneTiling } from "./tiling.svelte";
	import TilingSimulationResults from "./TilingSimulationResults.svelte";
	import type { SimulationMessage, SimulationMessageResult } from "./worker";

	interface SimulatorProps {
		tiling: PlaneTiling;
		getRandomizerSettings: () => RandomizerSettings;
		symmetric: boolean;
	}

	let props: SimulatorProps = $props();

	let message: SimulationMessage | null = $state(null);
	let countInput: number = $state(100000);

	const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
	worker.addEventListener("message", (event) => {
		message = event.data;
		if (event.data.kind === "result") console.log(event.data);
	});

	// for type safety, do not use worker.postMessage itself
	function workerPostMessage(message: SimulationMessage) {
		worker.postMessage(message);
	}

	function runSimulation(count: number) {
		message = null;
		workerPostMessage({
			kind: "settings",
			count,
			columns: props.tiling.columns,
			rows: props.tiling.rows,
			symmetric: props.symmetric,
			randomizer: props.getRandomizerSettings(),
			tileCounts: props.tiling.countTiles(),
		});
	}

	function cancelSimulation() {
		workerPostMessage({
			kind: "cancel",
		});
	}
</script>

<h3>Simulator</h3>

<i>Simulation copies settings from above</i>

<p>
	<label for="simulationCountInput">Simulation count:</label>
	<input id="simulationCountInput" type="number" bind:value={countInput} />
</p>

<p>
	<button onclick={() => runSimulation(countInput)}>Run simulation</button>
	<button onclick={() => cancelSimulation()}>Cancel simulation</button>
</p>

{#if message?.kind === "progress"}
	<p>
		Progress: {message.completed}/{message.total}
		{#if message.speed !== undefined}
			({message.speed.toFixed(2)}/s)
		{/if}
	</p>
{:else if message?.kind === "result"}
	<TilingSimulationResults {message} tiling={props.tiling} />
{/if}
