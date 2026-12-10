import { useComputed } from "@preact/signals";
import type { JSX } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { settings, unsignalSettings } from "../model.ts";
import { createSplitMix32 } from "../utils/rng.ts";
import { Boards } from "./Boards.tsx";
import type { Settings } from "../types.ts";

const newSeed = () => Math.random() * 2 ** 32;

/** Width of a landscape Letter sheet in CSS pixels (11in). */
const SHEET_WIDTH = 11 * 96;

export function PreviewBoards(): JSX.Element {
	const previewSettings = useComputed<Settings>(() => ({
		...unsignalSettings(settings),
		count: 2,
	}));

	const [seed, setSeed] = useState(newSeed);
	const frameRef = useSheetScale();

	// Recreate a new RNG each render with the same seed so we purposefully get the
	// same boards on each rerender. Only reseed the RNG when the user clicks the
	// "New preview boards" button.
	const rng = createSplitMix32(seed);
	const next = () => rng.next();

	return (
		<section class="preview" aria-labelledby="preview-heading">
			<div class="preview-head">
				<h2 id="preview-heading">Preview</h2>
				<p class="preview-hint">One printed sheet, updated as you type</p>
				<button
					type="button"
					class="button quiet"
					onClick={() => setSeed(newSeed())}
				>
					New preview boards
				</button>
			</div>
			<div class="sheet-frame" ref={frameRef}>
				<div class="sheet">
					<Boards settings={previewSettings.value} rng={next} />
				</div>
			</div>
		</section>
	);
}

/**
 * Scales the full-size sheet down to fit its frame. This uses a transform
 * rather than `zoom`, and `useResizeText` measures with `offsetHeight`, so the
 * preview's text sizes match the printed boards.
 */
function useSheetScale() {
	const ref = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const frame = ref.current;
		if (!frame || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(([entry]) => {
			const scale = Math.min(1, entry.contentRect.width / SHEET_WIDTH);
			frame.style.setProperty("--sheet-scale", scale.toFixed(4));
		});
		observer.observe(frame);
		return () => observer.disconnect();
	}, []);
	return ref;
}
