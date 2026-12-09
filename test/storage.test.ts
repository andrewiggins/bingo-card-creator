import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createDefaultSettings,
	createEntryGroup,
	resetSettings,
	settings,
	startSavingSettings,
	unsignalSettings,
} from "../src/model.ts";
import {
	STORAGE_KEY,
	clearSavedSettings,
	getChangedSettings,
	loadSettings,
	saveSettings,
} from "../src/storage.ts";

function store(data: unknown) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function stored() {
	const raw = localStorage.getItem(STORAGE_KEY);
	return raw ? JSON.parse(raw) : null;
}

const load = () => loadSettings(createDefaultSettings(), createEntryGroup);

/** A minimal in-memory Storage. The test environment has no localStorage. */
function createMemoryStorage(): Storage {
	const items = new Map<string, string>();
	return {
		get length() {
			return items.size;
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => [...items.keys()][index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, String(value)),
	};
}

beforeEach(() => {
	vi.stubGlobal("localStorage", createMemoryStorage());
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("getChangedSettings", () => {
	it("returns nothing for the defaults, even with different group ids", () => {
		expect(
			getChangedSettings(createDefaultSettings(), createDefaultSettings()),
		).toEqual({});
	});

	it("returns only the changed settings, without group ids", () => {
		const changed = createDefaultSettings();
		changed.title = "My party";
		changed.entryGroups[1]!.minPerBoard = 3;

		const result = getChangedSettings(changed, createDefaultSettings());
		expect(Object.keys(result)).toEqual(["title", "entryGroups"]);
		expect(result.title).toBe("My party");
		expect(result.entryGroups?.[1]).not.toHaveProperty("id");
		expect(result.entryGroups?.[1]?.minPerBoard).toBe(3);
	});
});

describe("saveSettings and loadSettings", () => {
	it("round-trips changed settings", () => {
		const changed = createDefaultSettings();
		changed.title = "My party";
		changed.count = 200;
		changed.entryGroups = [
			createEntryGroup({ name: "Only", entries: ["a", "b"], maxPerBoard: 1 }),
		];
		saveSettings(changed, createDefaultSettings());

		const loaded = load();
		expect(loaded.title).toBe("My party");
		expect(loaded.count).toBe(200);
		expect(loaded.entryGroups).toEqual([
			{
				id: expect.any(String),
				name: "Only",
				badgeImageUrl: "",
				entries: ["a", "b"],
				minPerBoard: 0,
				maxPerBoard: 1,
			},
		]);
		// Unchanged settings come from the current defaults.
		expect(loaded.backgroundImageUrl).toBe(
			createDefaultSettings().backgroundImageUrl,
		);
	});

	it("removes the saved data when the settings match the defaults", () => {
		store({ version: 1, settings: { title: "Old" } });
		saveSettings(createDefaultSettings(), createDefaultSettings());
		expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
	});

	it("returns the defaults when nothing is saved", () => {
		expect(getChangedSettings(load(), createDefaultSettings())).toEqual({});
	});

	it("ignores invalid JSON and unknown versions", () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		localStorage.setItem(STORAGE_KEY, "{not json");
		expect(load().title).toBe(createDefaultSettings().title);

		store({ version: 99, settings: { title: "Future" } });
		expect(load().title).toBe(createDefaultSettings().title);
	});

	it("ignores saved settings with the wrong type", () => {
		store({
			version: 1,
			settings: {
				title: 42,
				description: "Kept",
				grid: "unknown",
				count: "lots",
				entryGroups: [{ name: "Bad", entries: "not an array" }],
			},
		});
		const loaded = load();
		const defaults = createDefaultSettings();
		expect(loaded.title).toBe(defaults.title);
		expect(loaded.description).toBe("Kept");
		expect(loaded.grid).toBe(defaults.grid);
		expect(loaded.count).toBe(defaults.count);
		expect(loaded.entryGroups.map((g) => g.name)).toEqual(
			defaults.entryGroups.map((g) => g.name),
		);
	});

	it("treats a cleared minimum or maximum (saved as null) as empty", () => {
		store({
			version: 1,
			settings: {
				entryGroups: [
					{ name: "G", entries: ["a"], minPerBoard: null, maxPerBoard: null },
				],
			},
		});
		expect(load().entryGroups[0]).toMatchObject({
			minPerBoard: 0,
			maxPerBoard: null,
		});
	});

	it("round-trips the logo image URL, including removing it", () => {
		const changed = createDefaultSettings();
		changed.logoImageUrl = "";
		saveSettings(changed, createDefaultSettings());
		expect(load().logoImageUrl).toBe("");
		expect(createDefaultSettings().logoImageUrl).toBe("seattlejs-logo.png");
	});

	it("ignores a saved board count outside 1 to 1000", () => {
		const defaults = createDefaultSettings();
		for (const count of [1e20, 0, 2.5, 1001]) {
			store({ version: 1, settings: { count } });
			expect(load().count).toBe(defaults.count);
		}
		store({ version: 1, settings: { count: 1000 } });
		expect(load().count).toBe(1000);
	});

	it("only replaces the given keys, keeping other saved settings", () => {
		// Another tab saved a title.
		store({ version: 1, settings: { title: "From other tab" } });

		// This tab, loaded before that, changes the description.
		const changed = createDefaultSettings();
		changed.description = "From this tab";
		saveSettings(changed, createDefaultSettings(), ["description"]);

		expect(stored().settings).toEqual({
			title: "From other tab",
			description: "From this tab",
		});

		// Changing a key back to its default removes just that key.
		saveSettings(createDefaultSettings(), createDefaultSettings(), [
			"description",
		]);
		expect(stored().settings).toEqual({ title: "From other tab" });
	});

	it("round-trips a group's badge and defaults a missing badge to none", () => {
		const changed = createDefaultSettings();
		changed.entryGroups[1]!.badgeImageUrl = "https://example.com/logo.png";
		saveSettings(changed, createDefaultSettings());
		expect(load().entryGroups[1]!.badgeImageUrl).toBe(
			"https://example.com/logo.png",
		);

		store({
			version: 1,
			settings: { entryGroups: [{ name: "G", entries: ["a"] }] },
		});
		expect(load().entryGroups[0]!.badgeImageUrl).toBe("");
	});

	it("keeps working when localStorage throws", () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		vi.spyOn(localStorage, "removeItem").mockImplementation(() => {
			throw new Error("SecurityError");
		});
		vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error("QuotaExceededError");
		});
		vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error("SecurityError");
		});
		const changed = createDefaultSettings();
		changed.title = "x";
		expect(() => saveSettings(changed, createDefaultSettings())).not.toThrow();
		expect(load().title).toBe(createDefaultSettings().title);
		expect(() => clearSavedSettings()).not.toThrow();
	});
});

describe("startSavingSettings and resetSettings", () => {
	it("keeps another tab's edits when saving this tab's edits", () => {
		const stop = startSavingSettings();
		try {
			// Another tab saves a title after this tab loaded.
			store({ version: 1, settings: { title: "From other tab" } });

			settings.description = "From this tab";
			expect(stored().settings).toEqual({
				title: "From other tab",
				description: "From this tab",
			});
		} finally {
			stop();
			resetSettings();
		}
	});

	it("doesn't write anything when it starts", () => {
		store({ version: 1, settings: { title: "From other tab" } });
		const stop = startSavingSettings();
		stop();
		expect(stored().settings).toEqual({ title: "From other tab" });
	});

	it("saves edits as they happen and clears them on reset", () => {
		const stop = startSavingSettings();
		try {
			expect(stored()).toBeNull();

			settings.title = "Edited title";
			expect(stored()).toEqual({
				version: 1,
				settings: { title: "Edited title" },
			});

			settings.entryGroups[0]!.entries = ["Only entry"];
			expect(stored().settings.entryGroups[0].entries).toEqual(["Only entry"]);

			resetSettings();
			expect(stored()).toBeNull();
			expect(
				getChangedSettings(unsignalSettings(settings), createDefaultSettings()),
			).toEqual({});
		} finally {
			stop();
		}
	});
});
