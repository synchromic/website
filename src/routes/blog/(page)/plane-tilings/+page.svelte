<script module lang="ts">
	import type { Metadata } from "#lib/blogIndex.ts";

	export const metadata: Metadata = {
		title: "Plane tilings (literally)",
		date: new Date("2026-12-28T06:43:38.748Z"),
		description:
			"When I was sleep deprived on a plane flight, I noticed an interesting roof decoration, and began looking into its mathematics a bit too far.",
		thumbnail: "blog/plane-tilings/tilings-thumbnail",
	};
</script>

<script lang="ts">
	import BlogFigure from "#lib/components/BlogFigure.svelte";
	import Footnote from "#lib/components/footnote/Footnote.svelte";
	import { PlaneTiling } from "#lib/plane-tilings/tiling.svelte.ts";
	import TilingControls from "#lib/plane-tilings/TilingControls.svelte";
	import TilingEditor from "#lib/plane-tilings/TilingEditor.svelte";

	let catTiling = new PlaneTiling(10, 8, "goSjEw4PQAE=");

	function rhombs() {
		return Math.random() < 0.5 ? "rhombi" : "rhombuses";
	}
</script>

<p>
	Several months ago, I flew on a red-eye from Seattle to New York for an apartment hunting trip. As
	someone chronically unable to sleep on airplane flights, I spent a lot of time staring up at this
	pattern on the ceiling of this Airbus A320neo:
</p>

<BlogFigure src="plane-tilings/ceiling" imgClass="portrait" alt="Cool ceiling tiles on my flight" />

<p>
	If you fill in the blank spots, this is a <a
		href="https://en.wikipedia.org/wiki/Rhombille_tiling"
	>
		rhombille tiling
	</a>. Each ceiling panel in the airplane has the same pattern on it. This pattern has 44 rows and
	15 columns, for a total of 503 {rhombs()}, excluding the three that cross the panel boundary. The
	pattern is also rotationally symmetric about its center.
</p>

<p>
	At first glance, it seems like the {rhombs()} are totally randomly filled. However, this particular
	pattern has some interesting properties:
</p>

<ol>
	<li>
		there are no "snowflakes" (areas of six filled {rhombs()} that all share a common vertex),
	</li>
	<li>
		the contiguous areas of empty {rhombs()} are small: ignoring the period boundary, the largest have
		4 {rhombs()}.
	</li>
</ol>

<p>
	I wanted to investigate how likely these properties are, assuming the {rhombs()} are filled randomly.
	So, I wrote a tiling editor and a simulator:
</p>

<TilingEditor />

<p>
	On each iteration, the simulator generates a uniformly random symmetric tiling with exactly 312
	filled {rhombs()}, same as the airplane's tiling, then computes its snowflake count and largest
	empty area. I optimized the simulator to compute around 180,000 tilings per second on my laptop,
	and ran it for a billion iterations. Here are the results:
</p>

<BlogFigure
	src="plane-tilings/size-results"
	imgClass="landscape-med"
	alt="Results for largest empty area"
/>

<p>
	Only 4,097 iterations, or <b>0.00041%</b>, had a largest empty area (LEA) of four {rhombs()} or less.
	This is already very strong evidence that this tiling was not randomly generated. Odd LEAs are more
	common because the rotational symmetry doubles empty areas connected to the center tile.
</p>

<BlogFigure
	src="plane-tilings/snowflake-results"
	imgClass="landscape-med"
	alt="Results for snowflake counts"
/>

<p>
	Having zero snowflakes is also fairly rare: only <b>1.1%</b> of iterations had no snowflakes. Because
	of the rotational symmetry, odd numbers of snowflakes cannot appear.
</p>

<BlogFigure
	src="plane-tilings/combined-results"
	imgClass="landscape-med"
	alt="Combined results"
	caption="Odd snowflake counts hidden, colors on log scale"
/>

<p>
	And here are the combined results. 191 of the billion iterations ended up with no snowflakes and 4
	LEA. This gives us an overall probability of
	<b>0.000019%</b>, or 1 in 5.2 million, of randomly generating a pattern with these parameters.
</p>

<p>
	This is incredibly rare! Though I can never prove it for sure, it really does seem like the
	designers were aiming for these properties. Of course, you can make things seem arbitrarily rare
	if you use specific enough properties<Footnote name="specific">
		"Wow, this pattern also has four fish and a squiggle in the center!"
	</Footnote>, but I think snowflakes and connected areas are natural enough features to be
	interesting.
</p>

<p>
	That's pretty much all I wanted to say. Play around with the tiling editor, I spent way too much
	time on it. Try clicking "Load sample results" and checking out the tiling with 104 LEA, or either
	of the two tilings with 3 LEA, or a (0 snowflakes, 4 LEA) tiling, or whatever. Or run a simulation
	yourself with your own parameters. Or make some art out of the {rhombs()}!
</p>

<figure>
	<div class="landscape-small">
		<TilingControls tiling={catTiling} hideOutlines={true} scrolling={false} symmetric={false} />
	</div>
	<figcaption>Cat!</figcaption>
</figure>
