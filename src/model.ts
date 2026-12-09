import MurmurHash3 from "imurmurhash";
import { deepSignal } from "deepsignal";
import defaultImageUrl from "./assets/christmas-frame-card.jpg";
import entries from "./assets/entries.json";
import type { Board, Boards, Settings, SettingsSignals } from "./types.ts";

export const settings: SettingsSignals = deepSignal<Settings>({
	title: "SeattleJS Holiday Party 2023",
	description:
		"Find someone who matches each description. Write their name in the box (or otherwise mark the box).",
	entries: entries,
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

const defaultRng = () => Math.random();

function generateBoard(settings: Settings, rng = defaultRng): Board {
	const boardHash = MurmurHash3();

	const usedIndices = new Set<number>();
	const size = getGridSize(settings.grid);
	const freeSpaceIndex =
		settings.freeSpaceText !== "" ? Math.floor(size / 2) : -1;

	const entries: string[] = [];

	for (let j = 0; j < size; j++) {
		if (freeSpaceIndex === j) {
			entries.push(settings.freeSpaceText);
			continue;
		}

		let index;
		do {
			index = Math.floor(rng() * settings.entries.length);
		} while (usedIndices.has(index));

		const entry = settings.entries[index];
		entries.push(entry);
		boardHash.hash(entry);
		usedIndices.add(index);
	}

	usedIndices.clear();
	return { hash: boardHash.result().toString(16), entries, freeSpaceIndex };
}

export function validateBoardSettings(settings: Settings): {
	warnings: string[];
	errors: string[];
} {
	const size = getGridSize(settings.grid);
	const freeSpaceIndex =
		settings.freeSpaceText !== "" ? Math.floor(size / 2) : -1;

	// Calculate how many unique entries we need
	const entriesNeeded = freeSpaceIndex >= 0 ? size - 1 : size;

	const warnings: string[] = [];
	const errors: string[] = [];

	// Find duplicate entries and add an error with the duplicates
	const uniqueEntries = new Set(settings.entries);
	if (settings.entries.length > uniqueEntries.size) {
		const duplicates = new Set(
			settings.entries.filter(
				(entry, index, self) => self.indexOf(entry) !== index,
			),
		);
		if (duplicates.size > 0) {
			warnings.push(
				`Duplicate entries found: ${Array.from(duplicates).join(", ")}. Please ensure all entries are unique.`,
			);
		}
	}

	if (uniqueEntries.size < entriesNeeded) {
		errors.push(
			`Not enough entries: need ${entriesNeeded} entries, but only have ${uniqueEntries.size} unique entries.`,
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

	settings = {
		...settings,
		entries: Array.from(new Set(settings.entries)),
	};

	for (let i = 0; i < settings.count; i++) {
		const board = generateBoard(settings, rng);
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
