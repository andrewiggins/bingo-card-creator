import type { DeepSignal } from "deepsignal";

export interface Settings {
	title: string;
	description: string;
	entries: string[];
	grid: "5x5" | "36-bingo";
	freeSpaceText: string;
	humanBingo: boolean;
	count: number;
	backgroundImageUrl: string;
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
	freeSpaceIndex: number;
}
