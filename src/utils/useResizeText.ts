import { useLayoutEffect, useRef } from "preact/hooks";
import type { RefObject } from "preact";

const cache = new Map<string, Record<number, string>>();

function readCache(text: string, maxLines: number): string | undefined {
	return cache.get(text)?.[maxLines];
}

export function useResizeText(
	text: string,
	maxLines: number,
): [ref: RefObject<HTMLElement>, fontSize: string | undefined] {
	const ref = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		if (!ref.current) return;
		const span = ref.current;

		const cachedFontSize = readCache(text, maxLines);
		if (cachedFontSize) {
			// The render usually applies the cached size already. It doesn't when an
			// earlier cell in the same commit filled the cache, so apply it here.
			// Compare the inline style, not getComputedStyle(), so a cache hit
			// doesn't force a style recalculation.
			if (span.style.fontSize !== cachedFontSize) {
				span.style.fontSize = cachedFontSize;
			}

			return;
		}

		// A hidden cell (display: none) has no layout to measure. Leave it at
		// the default size and don't cache, so a visible cell measures it later.
		if (span.clientWidth === 0) return;

		const computedStyle = window.getComputedStyle(span);
		const initialFontSize = computedStyle.fontSize;
		const rawLineHeight = computedStyle.lineHeight;
		let lineHeight = 0.0;
		if (rawLineHeight === "normal") {
			lineHeight = 1.15625;
		} else if (rawLineHeight.match(/[^0-9.]$/)) {
			throw new Error(`lineHeight must be a number. Got ${rawLineHeight}`);
		} else {
			lineHeight = parseFloat(rawLineHeight);
		}

		const maxHeight = maxLines * lineHeight * parseFloat(initialFontSize);
		const minFontSize = 10;

		// Text overflows when it has too many lines, or when a single long word
		// (like "WebAssembly") is wider than the cell and gets clipped.
		// offsetHeight ignores transforms, so a scaled-down preview measures the
		// same as a printed board.
		const overflows = () =>
			span.offsetHeight > maxHeight || span.scrollWidth > span.clientWidth;

		let fontSize = parseFloat(initialFontSize);
		while (overflows() && fontSize > minFontSize) {
			fontSize--;
			span.style.fontSize = `${fontSize}px`;
		}

		const textCache = cache.get(text) ?? {};
		textCache[maxLines] = `${fontSize}px`;
		cache.set(text, textCache);
	}, [text, maxLines]);

	return [ref, readCache(text, maxLines)];
}
