<script lang="ts">
	import { PlaneTiling, type Tile } from "./tiling.svelte";
	import TilingDisplay from "./TilingDisplay.svelte";

	interface ControlsProps {
		tiling: PlaneTiling;
		hideOutlines: boolean;
		scrolling: boolean;
		symmetric: boolean;
	}

	let { tiling, hideOutlines, scrolling, symmetric }: ControlsProps = $props();
	let display: TilingDisplay;
	let hoveredTile: Tile | null = $state(null);
	let focusedCell: { r: number; c: number } | null = $state(null);

	function onclick(tile: Tile) {
		tiling.toggle(tile);
		if (symmetric) {
			const newTile = tiling.symmetricTile(tile);
			if (newTile !== null && !tile.equalTo(newTile)) {
				tiling.toggle(newTile);
			}
		}
	}

	function onhoverstart(tile: Tile) {
		hoveredTile = tile;
	}

	function onhoverend() {
		hoveredTile = null;
	}

	function tileHighlighted(tile: Tile) {
		if (hoveredTile === null) return false;
		if (hoveredTile.equalTo(tile)) {
			return true;
		}
		if (symmetric) {
			const newTile = tiling.symmetricTile(hoveredTile);
			if (tile.equalTo(newTile)) return true;
		}
		return false;
	}

	function onfocus(tile: Tile) {
		focusedCell = { r: tile.r, c: tile.c };
		onhoverstart?.(tile);
	}

	function onblur() {
		focusedCell = null;
		onhoverend?.();
	}

	function onkeydown(tile: Tile, event: KeyboardEvent) {
		if (event.key === "Enter") {
			onclick?.(tile);
			return;
		}
		if (!event.key.startsWith("Arrow")) return;
		// use focused row/column for source of truth here
		if (focusedCell === null) return;
		event.preventDefault(); // cancel event to prevent scrolling when hitting top/bottom
		const r = focusedCell.r;
		const c = focusedCell.c;
		let [dr, dc] = {
			ArrowUp: [-1, 0],
			ArrowDown: [1, 0],
			ArrowLeft: [0, -1],
			ArrowRight: [0, 1],
		}[event.key]!;
		if (tiling.tile(r + dr, c + dc, true) === null) dc *= 2;
		if (
			tiling.tile(r, c, true)?.equalTo(tiling.tile(r + dr, c + dc, true)) &&
			tiling.tile(r + 2 * dr, c + dc, true) !== null // if at top/bottom, snaps to wall
		) {
			dr *= 2;
		}
		const newTile = tiling.tile(r + dr, c + dc, true);
		if (newTile === null) return; // out of bounds or something
		display.getPolygon(newTile).focus();
		// focusedCell must be set after polygon focus else it gets overridden
		focusedCell = { r: r + dr, c: c + dc };
	}
</script>

<TilingDisplay
	bind:this={display}
	{tiling}
	{onclick}
	{onfocus}
	{onblur}
	{onkeydown}
	{hideOutlines}
	{scrolling}
	{onhoverstart}
	{onhoverend}
	{tileHighlighted}
/>
