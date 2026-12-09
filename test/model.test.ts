import { describe, expect, it } from "vitest";
import {
	generateBoards,
	settings,
	unsignalSettings,
	validateBoardSettings,
} from "../src/model.ts";
import { createSplitMix32 } from "../src/utils/rng.ts";
import type { Settings } from "../src/types.ts";

function makeSettings(overrides: Partial<Settings> = {}): Settings {
	return {
		title: "Test",
		description: "",
		entries: Array.from({ length: 30 }, (_, i) => `Entry ${i}`),
		grid: "5x5",
		freeSpaceText: "FREE",
		humanBingo: true,
		count: 10,
		backgroundImageUrl: "",
		...overrides,
	};
}

function seededRng(seed = 1): () => number {
	const rng = createSplitMix32(seed);
	return () => rng.next();
}

describe("unsignalSettings", () => {
	it("returns a plain copy of the settings", () => {
		const plain = unsignalSettings(settings);
		expect(plain.title).toBe(settings.title);
		expect(plain.entries).toEqual(settings.entries);
		expect(plain.entries).not.toBe(settings.entries);
	});
});

describe("validateBoardSettings", () => {
	it("passes with enough unique entries", () => {
		expect(validateBoardSettings(makeSettings())).toEqual({
			warnings: [],
			errors: [],
		});
	});

	it("needs one fewer entry when there is a free space", () => {
		const entries = Array.from({ length: 24 }, (_, i) => `${i}`);
		expect(validateBoardSettings(makeSettings({ entries })).errors).toEqual([]);
		expect(
			validateBoardSettings(makeSettings({ entries, freeSpaceText: "" }))
				.errors,
		).toHaveLength(1);
	});

	it("warns about duplicates and only counts unique entries", () => {
		const entries = [...Array.from({ length: 23 }, (_, i) => `${i}`), "0"];
		const result = validateBoardSettings(makeSettings({ entries }));
		expect(result.warnings).toEqual([expect.stringContaining("0")]);
		expect(result.errors).toEqual([
			expect.stringContaining("only have 23 unique entries"),
		]);
	});
});

describe("generateBoards", () => {
	it("generates the requested number of boards", () => {
		const { boards } = generateBoards(makeSettings(), seededRng());
		expect(boards).toHaveLength(10);
	});

	it("places the free space in the center with unique entries elsewhere", () => {
		const { boards } = generateBoards(makeSettings(), seededRng());
		for (const board of boards) {
			expect(board.entries).toHaveLength(25);
			expect(board.freeSpaceIndex).toBe(12);
			expect(board.entries[12]).toBe("FREE");
			expect(new Set(board.entries).size).toBe(25);
		}
	});

	it("omits the free space when its text is empty", () => {
		const { boards } = generateBoards(
			makeSettings({ freeSpaceText: "" }),
			seededRng(),
		);
		expect(boards[0]?.freeSpaceIndex).toBe(-1);
		expect(boards[0]?.entries).not.toContain("");
	});

	it("is deterministic for a given seed", () => {
		const a = generateBoards(makeSettings(), seededRng(42));
		const b = generateBoards(makeSettings(), seededRng(42));
		expect(a.boards.map((board) => board.hash)).toEqual(
			b.boards.map((board) => board.hash),
		);
	});

	it("throws when there are not enough entries", () => {
		expect(() =>
			generateBoards(makeSettings({ entries: ["a", "b"] }), seededRng()),
		).toThrow(AggregateError);
	});
});
