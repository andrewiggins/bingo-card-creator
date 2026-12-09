import { MAX_BOARD_COUNT } from "./constants.ts";
import type { EntryGroup, Settings } from "./types.ts";

export const STORAGE_KEY = "bingo-card-creator:settings";
const STORAGE_VERSION = 1;

/** An entry group as saved: the `id` is only a UI key, so it isn't stored. */
type StoredEntryGroup = Omit<EntryGroup, "id">;

type StoredSettings = Partial<
	Omit<Settings, "entryGroups"> & { entryGroups: StoredEntryGroup[] }
>;

interface StoredData {
	version: number;
	settings: StoredSettings;
}

function toStoredGroups(groups: EntryGroup[]): StoredEntryGroup[] {
	return groups.map(({ id: _id, ...group }) => group);
}

/**
 * Returns only the settings that differ from the defaults. Settings the user
 * hasn't changed keep following the app's defaults, so new default entries
 * still show up and the background image URL (which has a content hash in it)
 * doesn't go stale after a deploy.
 */
export function getChangedSettings(
	settings: Settings,
	defaults: Settings,
): StoredSettings {
	const changed: Record<string, unknown> = {};
	for (const key of Object.keys(defaults) as (keyof Settings)[]) {
		const value =
			key === "entryGroups"
				? toStoredGroups(settings.entryGroups)
				: settings[key];
		const defaultValue =
			key === "entryGroups"
				? toStoredGroups(defaults.entryGroups)
				: defaults[key];
		if (JSON.stringify(value) !== JSON.stringify(defaultValue)) {
			changed[key] = value;
		}
	}
	return changed as StoredSettings;
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

export function isValidBoardCount(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isInteger(value) &&
		value >= 1 &&
		value <= MAX_BOARD_COUNT
	);
}

function parseEntryGroup(value: unknown): StoredEntryGroup | undefined {
	if (typeof value !== "object" || value === null) return undefined;
	const group = value as Record<string, unknown>;
	if (typeof group.name !== "string") return undefined;
	if (
		!Array.isArray(group.entries) ||
		!group.entries.every((entry) => typeof entry === "string")
	) {
		return undefined;
	}

	return {
		name: group.name,
		badgeImageUrl:
			typeof group.badgeImageUrl === "string" ? group.badgeImageUrl : "",
		entries: group.entries,
		// An empty number input is saved as null (JSON has no NaN).
		minPerBoard: isFiniteNumber(group.minPerBoard) ? group.minPerBoard : 0,
		maxPerBoard: isFiniteNumber(group.maxPerBoard) ? group.maxPerBoard : null,
	};
}

/** Keeps each saved setting that has the right type and drops the rest. */
function parseStoredSettings(value: unknown): StoredSettings {
	if (typeof value !== "object" || value === null) return {};
	const stored = value as Record<string, unknown>;
	const settings: StoredSettings = {};

	for (const key of [
		"title",
		"description",
		"freeSpaceText",
		"backgroundImageUrl",
		"logoImageUrl",
	] as const) {
		if (typeof stored[key] === "string") settings[key] = stored[key];
	}
	if (stored.grid === "5x5") settings.grid = stored.grid;
	if (typeof stored.humanBingo === "boolean") {
		settings.humanBingo = stored.humanBingo;
	}
	if (isValidBoardCount(stored.count)) settings.count = stored.count;
	if (Array.isArray(stored.entryGroups)) {
		const groups = stored.entryGroups.map(parseEntryGroup);
		if (groups.every((group) => group !== undefined)) {
			settings.entryGroups = groups as StoredEntryGroup[];
		}
	}

	return settings;
}

function getStorage(): Storage | undefined {
	try {
		return globalThis.localStorage;
	} catch {
		// Accessing localStorage can throw, e.g. when storage is blocked.
		return undefined;
	}
}

/** Reads and validates the saved settings. Returns {} if there are none. */
function readStoredSettings(storage: Storage | undefined): StoredSettings {
	try {
		const raw = storage?.getItem(STORAGE_KEY);
		if (!raw) return {};
		const data = JSON.parse(raw) as Partial<StoredData>;
		if (data.version !== STORAGE_VERSION) return {};
		return parseStoredSettings(data.settings);
	} catch (error) {
		console.warn("Could not load saved settings", error);
		return {};
	}
}

/**
 * Returns the defaults with any saved settings applied. Invalid or unreadable
 * saved data is ignored.
 */
export function loadSettings(
	defaults: Settings,
	createGroup: (group: StoredEntryGroup) => EntryGroup,
): Settings {
	const { entryGroups, ...rest } = readStoredSettings(getStorage());
	return {
		...defaults,
		...rest,
		entryGroups: entryGroups?.map(createGroup) ?? defaults.entryGroups,
	};
}

/**
 * Saves the given settings `keys` (all settings by default) on top of the
 * latest saved settings. Only values that differ from the defaults are kept,
 * and the saved data is removed when nothing differs.
 *
 * Merging into the latest saved data, rather than replacing it, keeps edits
 * made to other settings in other tabs.
 */
export function saveSettings(
	settings: Settings,
	defaults: Settings,
	keys: readonly (keyof Settings)[] = Object.keys(
		defaults,
	) as (keyof Settings)[],
): void {
	const storage = getStorage();
	if (!storage) return;

	try {
		const stored: Record<string, unknown> = readStoredSettings(storage);
		const changed: Record<string, unknown> = getChangedSettings(
			settings,
			defaults,
		);
		for (const key of keys) {
			if (key in changed) {
				stored[key] = changed[key];
			} else {
				delete stored[key];
			}
		}

		if (Object.keys(stored).length === 0) {
			storage.removeItem(STORAGE_KEY);
			return;
		}

		const data: StoredData = { version: STORAGE_VERSION, settings: stored };
		storage.setItem(STORAGE_KEY, JSON.stringify(data));
	} catch (error) {
		console.warn("Could not save settings", error);
	}
}

export function clearSavedSettings(): void {
	try {
		getStorage()?.removeItem(STORAGE_KEY);
	} catch (error) {
		console.warn("Could not clear saved settings", error);
	}
}
