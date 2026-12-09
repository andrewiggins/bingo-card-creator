import { describe, expect, it } from "vitest";
import {
	createEntryGroup,
	generateBoards,
	getAllEntries,
	settings,
	unsignalSettings,
	validateBoardSettings,
} from "../src/model.ts";
import { createSplitMix32 } from "../src/utils/rng.ts";
import type { EntryGroup, Settings } from "../src/types.ts";

function range(length: number, prefix = ""): string[] {
	return Array.from({ length }, (_, i) => `${prefix}${i}`);
}

function group(
	entries: string[],
	overrides: Partial<Omit<EntryGroup, "id">> = {},
): EntryGroup {
	return createEntryGroup({ entries, ...overrides });
}

interface TestSettings extends Partial<Settings> {
	/** Shorthand for a single group with no limits. */
	entries?: string[];
}

function makeSettings({
	entries = range(30, "Entry "),
	...overrides
}: TestSettings = {}): Settings {
	return {
		title: "Test",
		description: "",
		entryGroups: [group(entries)],
		grid: "5x5",
		freeSpaceText: "FREE",
		humanBingo: true,
		count: 10,
		backgroundImageUrl: "",
		logoImageUrl: "",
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
		expect(plain.entryGroups).toEqual(settings.entryGroups);
		expect(plain.entryGroups).not.toBe(settings.entryGroups);
	});
});

describe("default settings", () => {
	it("requires at least one square from each sponsor", () => {
		const sponsors = settings.entryGroups
			.filter((g) => g.minPerBoard > 0)
			.map((g) => [g.name, g.minPerBoard, g.maxPerBoard]);
		expect(sponsors).toEqual([
			["CascadiaJS", 1, null],
			["Fingerprint", 1, null],
			["INTDEV", 1, null],
		]);
	});

	it("generates valid boards", () => {
		const plain = unsignalSettings(settings);
		expect(validateBoardSettings(plain).errors).toEqual([]);
		expect(new Set(getAllEntries(plain)).size).toBe(86);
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

	it("trims whitespace when deduplicating without mutating settings", () => {
		const entries = [...range(23), "0 ", "0\r"];
		const s = makeSettings({ entries });
		const result = validateBoardSettings(s);
		expect(result.warnings).toEqual([expect.stringContaining("0")]);
		expect(result.errors).toEqual([
			expect.stringContaining("only have 23 unique entries"),
		]);
		expect(s.entryGroups[0]?.entries).toEqual(entries);
	});

	it("warns and ignores entries that match the free space text", () => {
		const entries = [...range(23), " FREE "];
		const result = validateBoardSettings(makeSettings({ entries }));
		expect(result.warnings).toEqual([
			expect.stringContaining('Entry "FREE" matches the free space text'),
		]);
		expect(result.errors).toEqual([
			expect.stringContaining("only have 23 unique entries"),
		]);
	});

	it("errors on invalid board counts", () => {
		for (const count of [0, -5, 2.5, Number.NaN]) {
			const result = validateBoardSettings(makeSettings({ count }));
			expect(result.errors).toEqual([
				expect.stringContaining("Number of boards"),
			]);
		}
	});
});

describe("board count validation", () => {
	it.each([0, -1, 1.5, 1001, 1e20, NaN])("rejects %s boards", (count) => {
		expect(validateBoardSettings(makeSettings({ count })).errors).toEqual([
			"Number of boards must be a whole number from 1 to 1000.",
		]);
		expect(() => generateBoards(makeSettings({ count }), seededRng())).toThrow(
			AggregateError,
		);
	});

	it.each([1, 1000])("accepts %s boards", (count) => {
		expect(validateBoardSettings(makeSettings({ count })).errors).toEqual([]);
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

	it("delimits entries when hashing so concatenation boundaries do not collide", () => {
		// With rng returning 0.9999, swapRemove pops from the end and shuffle is a
		// no-op, so entries end up on the board in reverse order.
		const fixedRng = () => 0.9999;
		const rest = range(22, "R");
		const a = generateBoards(
			makeSettings({ count: 1, entries: [...rest, "23", "1"] }),
			fixedRng,
		);
		const b = generateBoards(
			makeSettings({ count: 1, entries: [...rest, "3", "12"] }),
			fixedRng,
		);
		expect(a.boards[0]?.entries.slice(0, 2)).toEqual(["1", "23"]);
		expect(b.boards[0]?.entries.slice(0, 2)).toEqual(["12", "3"]);
		expect(a.boards[0]?.hash).not.toBe(b.boards[0]?.hash);
	});

	it("trims entries on generated boards without mutating input settings", () => {
		const rawEntries = range(24, "Entry ").map((e) => ` ${e} `);
		const s = makeSettings({ entries: rawEntries, count: 1 });
		const { boards } = generateBoards(s, seededRng());
		for (const entry of boards[0]?.entries ?? []) {
			expect(entry).toBe(entry.trim());
		}
		expect(s.entryGroups[0]?.entries).toEqual(rawEntries);
	});

	it("never duplicates the free space text onto another cell", () => {
		const s = makeSettings({
			entries: [...range(24, "Entry "), "FREE"],
			count: 50,
		});
		for (const board of generateBoards(s, seededRng(5)).boards) {
			expect(board.entries.filter((e) => e === "FREE")).toHaveLength(1);
			expect(board.entries[board.freeSpaceIndex]).toBe("FREE");
		}
	});

	it("throws when there are not enough entries", () => {
		expect(() =>
			generateBoards(makeSettings({ entries: ["a", "b"] }), seededRng()),
		).toThrow(AggregateError);
	});

	it("throws when board count is invalid", () => {
		expect(() =>
			generateBoards(makeSettings({ count: 0 }), seededRng()),
		).toThrow(AggregateError);
	});
});

describe("entry groups", () => {
	const sponsorA = range(4, "A");
	const sponsorB = range(6, "B");
	const general = range(40, "G");

	function countFrom(board: { entries: string[] }, entries: string[]) {
		return board.entries.filter((entry) => entries.includes(entry)).length;
	}

	it("puts at least the minimum from each group on every board", () => {
		const s = makeSettings({
			count: 200,
			entryGroups: [
				group(general),
				group(sponsorA, { minPerBoard: 1 }),
				group(sponsorB, { minPerBoard: 2 }),
			],
		});
		const { boards } = generateBoards(s, seededRng(7));
		for (const board of boards) {
			expect(countFrom(board, sponsorA)).toBeGreaterThanOrEqual(1);
			expect(countFrom(board, sponsorB)).toBeGreaterThanOrEqual(2);
			expect(new Set(board.entries).size).toBe(25);
			expect(board.entries[12]).toBe("FREE");
		}
	});

	it("never exceeds a group's maximum", () => {
		const s = makeSettings({
			count: 200,
			entryGroups: [
				group(general),
				group(sponsorB, { minPerBoard: 1, maxPerBoard: 2 }),
			],
		});
		for (const board of generateBoards(s, seededRng(3)).boards) {
			const n = countFrom(board, sponsorB);
			expect(n).toBeGreaterThanOrEqual(1);
			expect(n).toBeLessThanOrEqual(2);
		}
	});

	it("allows a maximum of 0 to exclude a group", () => {
		const s = makeSettings({
			entryGroups: [group(general), group(sponsorA, { maxPerBoard: 0 })],
		});
		for (const board of generateBoards(s, seededRng()).boards) {
			expect(countFrom(board, sponsorA)).toBe(0);
		}
	});

	it("spreads required squares across the board", () => {
		const s = makeSettings({
			count: 200,
			entryGroups: [group(general), group(sponsorA, { minPerBoard: 1 })],
		});
		const positions = new Set<number>();
		for (const board of generateBoards(s, seededRng(11)).boards) {
			board.entries.forEach((entry, i) => {
				if (sponsorA.includes(entry)) positions.add(i);
			});
		}
		// Every non-free cell should hold a required square on some board.
		expect(positions.size).toBe(24);
	});

	it("records each cell's group, with -1 for the free space", () => {
		const groups = [group(general), group(sponsorA, { minPerBoard: 1 })];
		const s = makeSettings({ count: 50, entryGroups: groups });
		for (const board of generateBoards(s, seededRng(5)).boards) {
			expect(board.groupIndexes).toHaveLength(25);
			board.entries.forEach((entry, i) => {
				if (i === board.freeSpaceIndex) {
					expect(board.groupIndexes[i]).toBe(-1);
				} else {
					expect(groups[board.groupIndexes[i]!]!.entries).toContain(entry);
				}
			});
		}
	});

	it("ignores blank lines", () => {
		const s = makeSettings({ entries: [...range(24), "", "  "] });
		expect(validateBoardSettings(s).errors).toEqual([]);
		for (const board of generateBoards(s, seededRng()).boards) {
			expect(board.entries.filter((e) => e.trim() === "")).toEqual([]);
		}
	});

	it("warns about entries repeated across groups and uses them once", () => {
		const s = makeSettings({
			entryGroups: [group(range(30)), group(["0", "X"], { minPerBoard: 1 })],
		});
		expect(validateBoardSettings(s).warnings).toEqual([
			expect.stringContaining("0"),
		]);
		expect(getAllEntries(s)).toHaveLength(31);
	});

	it("errors when a group is smaller than its minimum", () => {
		const s = makeSettings({
			entryGroups: [
				group(general),
				group(sponsorA, { name: "Sponsor", minPerBoard: 5 }),
			],
		});
		expect(validateBoardSettings(s).errors).toEqual([
			expect.stringContaining('Group "Sponsor" needs at least 5'),
		]);
	});

	it("errors when the minimums exceed the board size", () => {
		const s = makeSettings({
			entryGroups: [
				group(range(20, "A"), { minPerBoard: 13 }),
				group(range(20, "B"), { minPerBoard: 12 }),
			],
		});
		expect(validateBoardSettings(s).errors).toEqual([
			expect.stringContaining("minimums add up to 25"),
		]);
	});

	it("errors when the maximums can't fill a board", () => {
		const s = makeSettings({
			entryGroups: [
				group(range(20, "A"), { maxPerBoard: 10 }),
				group(range(20, "B"), { maxPerBoard: 10 }),
			],
		});
		expect(validateBoardSettings(s).errors).toEqual([
			expect.stringContaining("only allow 20 squares"),
		]);
	});

	it("errors when a maximum is below the minimum", () => {
		const s = makeSettings({
			entryGroups: [
				group(general),
				group(sponsorB, { minPerBoard: 3, maxPerBoard: 2 }),
			],
		});
		expect(validateBoardSettings(s).errors).toEqual([
			expect.stringContaining("lower than its minimum"),
		]);
	});

	it("treats an empty minimum as 0", () => {
		const s = makeSettings({
			entryGroups: [group(general), group(sponsorA, { minPerBoard: NaN })],
		});
		expect(validateBoardSettings(s).errors).toEqual([]);
	});

	it("errors on negative minimums and maximums without misleading secondary errors", () => {
		const negMin = makeSettings({
			entryGroups: [
				group(general),
				group(sponsorA, { name: "Sponsor", minPerBoard: -1 }),
			],
		});
		expect(validateBoardSettings(negMin).errors).toEqual([
			expect.stringContaining('Group "Sponsor" has a negative minimum (-1)'),
		]);

		const negMax = makeSettings({
			entryGroups: [group(general, { name: "General", maxPerBoard: -1 })],
		});
		expect(validateBoardSettings(negMax).errors).toEqual([
			expect.stringContaining('Group "General" has a negative maximum (-1)'),
		]);
	});

	it("handles tight capacity when multiple groups hit their maximums", () => {
		const groupA = range(10, "A");
		const groupB = range(10, "B");
		const groupC = range(10, "C");
		const groupD = range(10, "D");
		const s = makeSettings({
			count: 100,
			entryGroups: [
				group(groupA, { minPerBoard: 2, maxPerBoard: 6 }),
				group(groupB, { minPerBoard: 0, maxPerBoard: 6 }),
				group(groupC, { minPerBoard: 3, maxPerBoard: 6 }),
				group(groupD, { minPerBoard: 0, maxPerBoard: 6 }),
				group([], { name: "Empty" }),
			],
		});
		for (const board of generateBoards(s, seededRng(17)).boards) {
			expect(new Set(board.entries).size).toBe(25);
			expect(countFrom(board, groupA)).toBe(6);
			expect(countFrom(board, groupB)).toBe(6);
			expect(countFrom(board, groupC)).toBe(6);
			expect(countFrom(board, groupD)).toBe(6);
		}
	});

	it("handles exact minimums that fill the entire board", () => {
		const groupA = range(12, "A");
		const groupB = range(15, "B");
		const groupC = range(10, "C");
		const s = makeSettings({
			count: 50,
			entryGroups: [
				group(groupA, { minPerBoard: 12 }),
				group(groupB, { minPerBoard: 12, maxPerBoard: 12 }),
				group(groupC),
			],
		});
		for (const board of generateBoards(s, seededRng(19)).boards) {
			expect(new Set(board.entries).size).toBe(25);
			expect(countFrom(board, groupA)).toBe(12);
			expect(countFrom(board, groupB)).toBe(12);
			expect(countFrom(board, groupC)).toBe(0);
		}
	});
});
