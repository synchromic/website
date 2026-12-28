<script lang="ts">
	import { browser } from "$app/env";
	import { PlaneTiling } from "./tiling.svelte";
	import { largestEmptyComponent, snowflakes } from "./calculator";
	import TilingRandomizer from "./TilingRandomizer.svelte";
	import TilingSimulator from "./TilingSimulator.svelte";
	import TilingControls from "./TilingControls.svelte";

	const defaultCode =
		"Xa2cN0T1219L6v9afirsmy8vVftoenV9fH31UfGuO0f3xllx3nnXejtu21was+Wr74nx+/hvxM333VDVVp12";
	const sizeLimit = { columns: 40, rows: 80 };
	let tiling = new PlaneTiling(15, 44, defaultCode);

	let symmetricInput = $state(true);
	let canBeSymmetric = $derived(tiling.canBeSymmetric());
	let symmetric = $derived(symmetricInput && canBeSymmetric);
	let hideOutlines = $state(true);
	let scrolling = $state(false);
	let tileCounts = $derived(tiling.countTiles());

	let code = $derived(tiling.getCode());
	let codeError = $state(false);

	let randomizer: TilingRandomizer | undefined = $state();

	function testBase64(code: string): boolean {
		try {
			Uint8Array.fromBase64(code);
			return true;
		} catch (_) {
			return false;
		}
	}

	function onCodeInput() {
		codeError = !testBase64(code);
	}

	function onCodeChange() {
		codeError = !testBase64(code);
		if (codeError) return;
		tiling.setCode(code);
	}

	// prefer using tiling.columns/rows over these directly
	let columnsInput = $state(15);
	let rowsInput = $state(44);

	function onColumnsChange() {
		columnsInput = Math.max(1, Math.min(sizeLimit.columns, columnsInput));
		tiling.columns = columnsInput;
	}

	function onRowsChange() {
		rowsInput = Math.max(1, Math.min(sizeLimit.rows, rowsInput));
		tiling.rows = rowsInput;
	}
</script>

<div class={{ container: true, scrolling }}>
	<div class={{ left: true, scrolling }}>
		<TilingControls {tiling} {hideOutlines} {scrolling} {symmetric} />
	</div>
	<!-- use an <aside> to avoid reader mode showing it -->
	<aside class="right" aria-label="Interactive tiling editor sidebar">
		<h2>Tiling Editor</h2>
		<noscript>
			<p style="color: red">
				Javascript is disabled, so the editor won't work, but you can still look at it!
			</p>
		</noscript>
		<p>
			<button onclick={() => tiling.setAll(false)}>Clear</button>
			<button onclick={() => tiling.setAll(true)}>Fill</button>
			<button
				onclick={() => {
					tiling.columns = columnsInput = 15;
					tiling.rows = rowsInput = 44;
					tiling.setCode(defaultCode);
				}}
			>
				Default
			</button>
		</p>
		<p>
			<label for="columnsInput">Columns:</label>
			<input
				id="columnsInput"
				type="number"
				bind:value={columnsInput}
				onchange={onColumnsChange}
				min={1}
				max={sizeLimit.columns}
				autocomplete="off"
			/>
		</p>
		<p>
			<label for="rowsInput">Rows:</label>
			<input
				id="rowsInput"
				type="number"
				bind:value={rowsInput}
				onchange={onRowsChange}
				min={1}
				max={sizeLimit.rows}
				autocomplete="off"
			/>
		</p>
		<p>
			<label for="symmetricInput">Keep symmetry:</label>
			<input
				id="symmetricInput"
				type="checkbox"
				bind:checked={symmetricInput}
				disabled={!canBeSymmetric}
			/>
			{#if !canBeSymmetric}
				<i>Grid is rotationally asymmetric</i>
			{/if}
		</p>
		<p>
			<label for="codeInput">Code:</label>
			<input
				id="codeInput"
				class={{ error: codeError }}
				type="text"
				bind:value={code}
				oninput={onCodeInput}
				onchange={onCodeChange}
				autocomplete="off"
			/>
		</p>

		<TilingRandomizer {symmetric} {tiling} {tileCounts} bind:this={randomizer} />

		<h3>Visual settings</h3>
		<p>
			<label for="scrollingInput">Enable scrolling:</label>
			<input id="scrollingInput" type="checkbox" bind:checked={scrolling} />
		</p>
		<p>
			<label for="outlineInput">Hide empty outlines:</label>
			<input id="outlineInput" type="checkbox" bind:checked={hideOutlines} />
		</p>

		<h3>Stats</h3>
		<p>Filled: {tileCounts.filled} ({Math.round((tileCounts.filled / tileCounts.total) * 100)}%)</p>
		<p>Empty: {tileCounts.empty} ({Math.round((tileCounts.empty / tileCounts.total) * 100)}%)</p>
		<p>Snowflakes: {snowflakes(tiling)}</p>
		<p>Largest empty component: {largestEmptyComponent(tiling, false)}</p>

		{#if browser && window.Worker}
			<TilingSimulator {tiling} getRandomizerSettings={randomizer.getSettings} {symmetric} />
		{:else}
			<p>Could not load simulation as Web Workers are not available</p>
		{/if}
	</aside>
</div>

<style>
	.container {
		align-self: center;
		width: 90%;

		display: flex;
		flex-direction: row;
		gap: 1em;
		&.scrolling {
			max-height: 600px;
		}
	}

	.left {
		min-width: 50%;
		max-width: 50%;
		&.scrolling {
			overflow: scroll;
		}
	}

	.right {
		flex-grow: 1;

		padding: 0.7em;
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		min-width: 0;

		border: 1px solid var(--foreground-color-d);
	}

	@media (max-width: 700px) {
		.container {
			flex-direction: column-reverse;
		}

		.left {
			max-width: 90vw;
		}
	}

	input.error {
		background-color: #ffcccc;
	}
</style>
