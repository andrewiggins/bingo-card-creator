import type { DeepSignal } from "deepsignal";

export interface Settings {
	title: string;
	description: string;
	entryGroups: EntryGroup[];
	grid: "5x5" | "36-bingo";
	freeSpaceText: string;
	humanBingo: boolean;
	count: number;
	/** Optional photo behind the whole card. Empty for none. */
	backgroundImageUrl: string;
	/** Optional logo shown beside the title. Empty for none. Relative URLs resolve against the app's URL. */
	logoImageUrl: string;
}

export interface EntryGroup {
	/** Stable identifier used as a UI key. Not shown to users. */
	id: string;
	name: string;
	/**
	 * Image shown in the corner of this group's squares, e.g. a sponsor logo.
	 * Empty for no badge. Relative URLs resolve against the app's URL.
	 */
	badgeImageUrl: string;
	entries: string[];
	/** Every board gets at least this many squares from this group. */
	minPerBoard: number;
	/** No board gets more than this many squares from this group. `null` means no limit. */
	maxPerBoard: number | null;
}

export type SettingsSignals = DeepSignal<Settings>;

export interface Boards {
	metadata: {
		duplicates: Record<string, number>;
	};
	boards: Board[];
}

export interface Board {
	hash: string;
	entries: string[];
	/** The index in `Settings.entryGroups` of each cell's group, or -1 for the free space. */
	groupIndexes: number[];
	freeSpaceIndex: number;
}
