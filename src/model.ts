import MurmurHash3 from "imurmurhash";
import { deepSignal } from "deepsignal";
import defaultImageUrl from "./assets/christmas-frame-card.jpg";
import defaultEntryGroups from "./assets/entry-groups.json";
import type {
	Board,
	Boards,
	EntryGroup,
	Settings,
	SettingsSignals,
} from "./types.ts";

let nextGroupId = 0;

export function createEntryGroup(
	group: Partial<Omit<EntryGroup, "id">> = {},
): EntryGroup {
	return {
		id: `group-${nextGroupId++}`,
		name: "",
		entries: [],
		minPerBoard: 0,
		maxPerBoard: null,
		...group,
	};
}

export const settings: SettingsSignals = deepSignal<Settings>({
	title: "SeattleJS Holiday Party 2026",
	description:
		"Find someone who matches each description. Write their name in the box (or otherwise mark the box).",
	entryGroups: defaultEntryGroups.map((group) => createEntryGroup(group)),
	grid: "5x5",
	freeSpaceText: "FREE SPACE",
	humanBingo: true,
	count: 100,
	backgroundImageUrl: defaultImageUrl,
});

export function unsignalSettings(settings: SettingsSignals): Settings {
	return JSON.parse(JSON.stringify(settings));
}

function getGridSize(grid: Settings["grid"]): number {
	if (grid === "5x5") return 25;
	throw new Error(`Unknown grid: ${grid}`);
}

function getFreeSpaceIndex(settings: Settings, size: number): number {
	return settings.freeSpaceText !== "" ? Math.floor(size / 2) : -1;
}

function groupLabel(group: EntryGroup, index: number): string {
	return group.name.trim() !== "" ? `"${group.name.trim()}"` : `#${index + 1}`;
}

/** Group settings cleaned up for generation: no blank or duplicate entries and valid limits. */
interface NormalizedGroup {
	label: string;
	entries: string[];
	min: number;
	max: number;
}

interface NormalizedEntries {
	groups: NormalizedGroup[];
	duplicates: string[];
	invalidLimits: string[];
}

/**
 * Drops blank lines and keeps only the first occurrence of an entry that
 * appears more than once (within a group or across groups).
 */
function normalizeEntryGroups(entryGroups: EntryGroup[]): NormalizedEntries {
	const seen = new Set<string>();
	const duplicates = new Set<string>();
	const invalidLimits: string[] = [];

	const groups = entryGroups.map((group, index): NormalizedGroup => {
		const label = groupLabel(group, index);
		const entries: string[] = [];
		for (const entry of group.entries) {
			if (entry.trim() === "") continue;
			if (seen.has(entry)) {
				duplicates.add(entry);
				continue;
			}
			seen.add(entry);
			entries.push(entry);
		}

		const rawMin = group.minPerBoard;
		const rawMax = group.maxPerBoard;
		const min = Number.isFinite(rawMin) ? Math.max(0, Math.floor(rawMin)) : 0;
		const max =
			rawMax != null && Number.isFinite(rawMax)
				? Math.max(0, Math.floor(rawMax))
				: Infinity;

		if (max < min) {
			invalidLimits.push(
				`Group ${label} has a maximum (${max}) lower than its minimum (${min}).`,
			);
		}

		return { label, entries, min, max };
	});

	return { groups, duplicates: [...duplicates], invalidLimits };
}

/** Returns all unique entries across every group. */
export function getAllEntries(settings: Settings): string[] {
	return normalizeEntryGroups(settings.entryGroups).groups.flatMap(
		(group) => group.entries,
	);
}

const defaultRng = () => Math.random();

/** Removes and returns a random item from `items`. */
function takeRandom<T>(items: T[], rng: () => number): T {
	const index = Math.floor(rng() * items.length);
	const [item] = items.splice(index, 1);
	return item as T;
}

function shuffle<T>(items: T[], rng: () => number): void {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[items[i], items[j]] = [items[j] as T, items[i] as T];
	}
}

function generateBoard(
	settings: Settings,
	groups: NormalizedGroup[],
	rng = defaultRng,
): Board {
	const boardHash = MurmurHash3();
	const size = getGridSize(settings.grid);
	const freeSpaceIndex = getFreeSpaceIndex(settings, size);
	const squaresNeeded = freeSpaceIndex >= 0 ? size - 1 : size;

	const remaining = groups.map((group) => [...group.entries]);
	const counts = groups.map(() => 0);
	const picked: string[] = [];

	// First satisfy each group's minimum...
	groups.forEach((group, i) => {
		for (let n = 0; n < group.min; n++) {
			picked.push(takeRandom(remaining[i], rng));
			counts[i]++;
		}
	});

	// ...then fill the rest at random from groups that haven't hit their maximum.
	while (picked.length < squaresNeeded) {
		const available: { entry: string; group: number }[] = [];
		groups.forEach((group, i) => {
			if (counts[i] >= group.max) return;
			for (const entry of remaining[i]) available.push({ entry, group: i });
		});

		const { entry, group } = takeRandom(available, rng);
		remaining[group].splice(remaining[group].indexOf(entry), 1);
		counts[group]++;
		picked.push(entry);
	}

	// Shuffle so required squares don't always land in the first cells.
	shuffle(picked, rng);

	const entries: string[] = [];
	for (let j = 0; j < size; j++) {
		if (freeSpaceIndex === j) {
			entries.push(settings.freeSpaceText);
			continue;
		}

		const entry = picked.shift() as string;
		entries.push(entry);
		boardHash.hash(entry);
	}

	return { hash: boardHash.result().toString(16), entries, freeSpaceIndex };
}

export function validateBoardSettings(settings: Settings): {
	warnings: string[];
	errors: string[];
} {
	const size = getGridSize(settings.grid);
	const freeSpaceIndex = getFreeSpaceIndex(settings, size);

	// Calculate how many unique entries we need
	const entriesNeeded = freeSpaceIndex >= 0 ? size - 1 : size;

	const warnings: string[] = [];
	const errors: string[] = [];

	const { groups, duplicates, invalidLimits } = normalizeEntryGroups(
		settings.entryGroups,
	);

	if (duplicates.length > 0) {
		warnings.push(
			`Duplicate entries found: ${duplicates.join(", ")}. Please ensure all entries are unique.`,
		);
	}

	const uniqueCount = groups.reduce((sum, g) => sum + g.entries.length, 0);
	if (uniqueCount < entriesNeeded) {
		errors.push(
			`Not enough entries: need ${entriesNeeded} entries, but only have ${uniqueCount} unique entries.`,
		);
	}

	errors.push(...invalidLimits);

	for (const group of groups) {
		if (group.min > group.entries.length) {
			errors.push(
				`Group ${group.label} needs at least ${group.min} squares per board, but only has ${group.entries.length} unique entries.`,
			);
		}
	}

	const minTotal = groups.reduce((sum, g) => sum + g.min, 0);
	if (minTotal > entriesNeeded) {
		errors.push(
			`Group minimums add up to ${minTotal} squares, but a board only has ${entriesNeeded}.`,
		);
	}

	const capacity = groups.reduce(
		(sum, g) => sum + Math.min(g.entries.length, g.max),
		0,
	);
	if (uniqueCount >= entriesNeeded && capacity < entriesNeeded) {
		errors.push(
			`Group maximums only allow ${capacity} squares per board, but a board needs ${entriesNeeded}.`,
		);
	}

	return { warnings, errors };
}

export function generateBoards(settings: Settings, rng?: () => number): Boards {
	const { errors } = validateBoardSettings(settings);
	if (errors.length > 0) {
		throw new AggregateError(errors);
	}

	const duplicates: Record<string, number> = {};
	const boardIds = new Set<string>();
	const boards: Board[] = [];

	const { groups } = normalizeEntryGroups(settings.entryGroups);

	for (let i = 0; i < settings.count; i++) {
		const board = generateBoard(settings, groups, rng);
		boards.push(board);

		const id = board.hash;
		if (boardIds.has(id)) {
			duplicates[id] = (duplicates[id] ?? 1) + 1;
		}

		boardIds.add(board.hash);
	}

	if (boardIds.size !== boards.length) {
		console.log("Duplicate boards found!", duplicates);
	}

	// debugDuplicates(boardIds, boards);

	return { boards, metadata: { duplicates } };
}

function debugDuplicates(boardIds: Set<string>, boards: Board[]): void {
	const otherIdsArray = localStorage.getItem("duplicates")?.split(",") ?? [];
	const otherIds = new Set(otherIdsArray);

	if (otherIdsArray.length !== otherIds.size) {
		console.log("Sanity check failed. otherIds contains duplicates!");
	}

	console.log("Other duplicates size:", otherIds.size);

	let intersection = new Set([...otherIds].filter((x) => boardIds.has(x)));

	if (intersection.size > 0) {
		console.log("Duplicate boards found!", intersection);

		for (let id of intersection) {
			console.log(
				"Duplicate board:",
				boards.find((b) => b.hash === id),
			);
		}
	} else {
		console.log("No duplicates found!");
	}

	const union = new Set([...otherIds, ...boardIds]);
	localStorage.setItem("duplicates", [...union].join(","));
}
