import { useComputed } from "@preact/signals";
import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { settings, unsignalSettings } from "../model.ts";
import { createSplitMix32 } from "../utils/rng.ts";
import { Boards } from "./Boards.tsx";
import type { Settings } from "../types.ts";

const newSeed = () => Math.random() * 2 ** 32;

export function PreviewBoards(): JSX.Element {
	const previewSettings = useComputed<Settings>(() => ({
		...unsignalSettings(settings),
		count: 2,
	}));

	const [seed, setSeed] = useState(newSeed);

	// Recreate a new RNG each render with the same seed so we purposefully get the
	// same boards on each rerender. Only reseed the RNG when the user clicks the
	// "New preview boards" button.
	const rng = createSplitMix32(seed);
	const next = () => rng.next();

	return (
		<>
			<h2>Preview</h2>
			<p>
				<button type="button" onClick={() => setSeed(newSeed())}>
					New preview boards
				</button>
			</p>
			<Boards settings={previewSettings.value} rng={next} />
		</>
	);
}
