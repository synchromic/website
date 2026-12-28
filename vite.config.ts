import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, loadEnv } from "vite";
import path from "path";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");

	// bugfix: svelte uses "http://svelte-prerender" as the origin when prerendering
	// which is useless when trying to use the page url in meta tags
	// so we can change that using the paths.origin config
	const origin = env.ORIGIN;
	if (!origin) {
		throw new Error("ORIGIN not in .env");
	}
	console.log(origin);

	return {
		resolve: {
			alias: {
				$lib: path.join(import.meta.dirname, "./src/lib"),
				$routes: path.join(import.meta.dirname, "./src/routes"),
			},
		},
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
				},
				adapter: adapter(),
				paths: {
					origin,
				},
			}),
		],
		worker: {
			plugins: () => [svelte()],
			format: "es",
		},
	};
});
