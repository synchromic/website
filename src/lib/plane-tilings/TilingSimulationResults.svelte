<script lang="ts">
	import type { PlaneTiling } from "./tiling.svelte";
	import type { SimulationMessageResult } from "./worker";

	let { message, tiling }: { message: SimulationMessageResult; tiling: PlaneTiling } = $props();

	let statSelect: "snowflakes" | "sizes" = $state("sizes");

	// for a given statistic, return a sorted [value, [count, example]][] table
	// example chosen uniformly among all examples with equal value
	function getTable(stat: "snowflakes" | "sizes", message: SimulationMessageResult) {
		const toValue = (ind: number) => (stat === "snowflakes" ? ind & 0xfffff : ind >> 20);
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

<h4>Results</h4>

<p>Total: {message.total}</p>
<p>
	<label for="statSelect">Stat:</label>
	<select id="statSelect" bind:value={statSelect}>
		<option value="snowflakes">Snowflake counts</option>
		<option value="sizes">Empty component sizes</option>
		<option value="both">Both</option>
	</select>
</p>
{#if statSelect === "sizes" || statSelect === "snowflakes"}
	<p>Click on an underlined value to view an example tiling.</p>
	<div class="table-div">
		<table class="full-width">
			<thead>
				<tr>
					<th> {statSelect === "sizes" ? "Component size" : "Snowflakes"}</th>
					<th>Count</th>
				</tr>
			</thead>
			<tbody>
				{#each getTable(statSelect, message) as [value, [count, example]] (value)}
					<tr>
						<td>{value}</td>
						<td>
							<button onclick={() => tiling.setCode(example)}>
								{count}
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{:else if statSelect === "both"}
	<p>
		Columns are snowflake counts, rows are largest empty component sizes. Click on an underlined
		value to view an example tiling.
	</p>
	<div class="table-div scrolling-table">
		<table class="matrix">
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
									<button onclick={() => tiling.setCode(example)}>{count}</button>
								{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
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
		contain: inline-size;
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

	tr:nth-child(even) {
		background-color: #ffffff16;
	}

	.matrix tr td:nth-child(even) {
		background-color: #ffffff16;
	}
</style>
