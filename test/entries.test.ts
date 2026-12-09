import { describe, expect, it } from "vitest";
import entryGroups from "../src/assets/entry-groups.json";

// See docs/writing-entries.md for how these limits were measured.
const MAX_ENTRY_LENGTH = 40;
const MAX_WORD_LENGTH = 13;

const entries = entryGroups.flatMap((group) => group.entries);

describe("default entries", () => {
	it(`are at most ${MAX_ENTRY_LENGTH} characters`, () => {
		const tooLong = entries.filter((e) => e.length > MAX_ENTRY_LENGTH);
		expect(tooLong).toEqual([]);
	});

	it(`have no word longer than ${MAX_WORD_LENGTH} characters`, () => {
		const tooLong = entries.filter((e) =>
			e.split(/\s+/).some((word) => word.length > MAX_WORD_LENGTH),
		);
		expect(tooLong).toEqual([]);
	});

	it("are unique across groups", () => {
		expect(new Set(entries).size).toBe(entries.length);
	});

	it("spell SeattleJS with a capital S", () => {
		expect(
			entries.filter((e) => /seattlejs/i.test(e) && !e.includes("SeattleJS")),
		).toEqual([]);
	});
});
