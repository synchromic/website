<script lang="ts">
	import type { RandomizerSettings } from "./randomizer";
	import type { PlaneTiling } from "./tiling.svelte";
	import type { SimulationMessage, SimulationMessageResult } from "./worker";

	interface SimulatorProps {
		tiling: PlaneTiling;
		getRandomizerSettings: () => RandomizerSettings;
		symmetric: boolean;
	}

	let props: SimulatorProps = $props();

	let message: SimulationMessage | null = $state(null);
	let countInput: number = $state(100000);
	let resultSelect: "snowflakes" | "sizes" = $state("sizes");

	const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
	worker.addEventListener("message", (event) => {
		message = event.data;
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

	// for a given statistic, return a sorted [value, [count, example]][] table
	// example chosen uniformly among all examples with equal value
	function getTable(kind: "snowflakes" | "sizes", message: SimulationMessageResult) {
		const toValue = (ind: number) => (kind === "snowflakes" ? ind & 0xfffff : ind >> 20);
		const result = new Map<number, [number, string]>();
		for (const [ind, count] of message.counts.entries()) {
			const example = message.examples.get(ind)!;
			const value = toValue(ind);
			const [oldCount, oldExample] = result.get(value) ?? [0, ""];
			const newCount = oldCount + count;
			// uniform stream sampling, weighted by count
			const newExample = Math.random() < count / newCount ? example : oldExample;
			result.set(value, [newCount, newExample]);
		}
		return result
			.entries()
			.toArray()
			.sort((a, b) => a[0] - b[0]);
	}

	// returns (snowflake labels, size label, [count, example] matrix)
	// in the matrix, snowflakes are the rows, sizes are the columns (though we might
	// transpose it for the display)
	function get2dTable(
		message: SimulationMessageResult,
	): [number[], number[], [number, string][][]] {
		const snowflakeVals = new Set<number>();
		const sizeVals = new Set<number>();
		const map = new Map<number, [number, string]>();
		for (const [ind, count] of message.counts.entries()) {
			const example = message.examples.get(ind)!;
			const snowflakes = ind & 0xfffff;
			const size = ind >> 20;
			snowflakeVals.add(snowflakes);
			sizeVals.add(size);
			map.set(ind, [count, example]);
		}
		const snowflakeLabels = snowflakeVals
			.keys()
			.toArray()
			.sort((a, b) => a - b);
		const sizeLabels = sizeVals
			.keys()
			.toArray()
			.sort((a, b) => a - b);
		let matrix = [];
		for (const snowflakes of snowflakeLabels) {
			let row: [number, string][] = [];
			for (const size of sizeLabels) {
				let ind = (size << 20) + snowflakes;
				row.push(map.get(ind) ?? [0, ""]);
			}
			matrix.push(row);
		}
		return [snowflakeLabels, sizeLabels, matrix];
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
	<p>Total: {message.total}</p>
	<p>
		<label for="resultSelect">Show:</label>
		<select bind:value={resultSelect}>
			<option value="snowflakes">Snowflake counts</option>
			<option value="sizes">Empty component sizes</option>
			<option value="both">Both</option>
		</select>
	</p>
	{#if resultSelect === "sizes" || resultSelect === "snowflakes"}
		<div class="table-div">
			<table class="full-width">
				<thead>
					<tr>
						<th> {resultSelect === "sizes" ? "Component size" : "Snowflakes"}</th>
						<th>Count</th>
					</tr>
				</thead>
				<tbody>
					{#each getTable(resultSelect, message) as [value, [count, example]] (value)}
						<tr>
							<td>{value}</td>
							<td>
								<button onclick={() => props.tiling.setCode(example)}>
									{count}
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if resultSelect === "both"}
		<div class="table-div scrolling-table">
			<table>
				{const [snowflakeLabels, sizeLabels, matrix] = $derived(get2dTable(message))}
				<tbody>
					<tr>
						<td></td>
						{#each snowflakeLabels as snowflakes (snowflakes)}
							<td>{snowflakes}</td>
						{/each}
					</tr>
					{#each sizeLabels as size, sizeInd (size)}
						<tr>
							<td>{size}</td>
							{#each snowflakeLabels as snowflakes, snowflakeInd (snowflakes)}
								{const [count, example] = $derived(matrix[snowflakeInd][sizeInd])}
								<td>
									{#if count > 0}
										<button onclick={() => props.tiling.setCode(example)}>{count}</button>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<style>
	.table-div {
		max-height: 300px;
		overflow-y: auto;
		/* get the scrollbar out of the way */
		padding-right: 12px;

		table {
			table-layout: fixed;
			border-collapse: collapse;
		}
	}

	.scrolling-table {
		max-width: 100%;
		overflow-x: auto;
	}

	th,
	td {
		border: 1px solid var(--foreground-color-d);
		padding: 0.3em;
		text-align: right;

		button {
			all: unset;
			cursor: pointer;
			text-decoration: underline;
		}
	}
</style>
