import { beforeAll, describe, expect, it, vi } from "vitest";
import entryGroups from "../src/assets/entry-groups.json";

describe("app", () => {
	beforeAll(async () => {
		document.body.innerHTML = `<div id="root"></div>`;
		await import("../src/index.tsx");
	});

	it("renders the generator heading", () => {
		expect(document.querySelector("h1")?.textContent).toBe(
			"Bingo Card Generator",
		);
	});

	it("renders the preview and generated boards", () => {
		const boards = document.querySelectorAll(".board");
		// 2 preview boards + the default 100 generated boards
		expect(boards.length).toBe(102);
		expect(boards[0]?.querySelectorAll(".cell").length).toBe(25);
	});

	it("puts at least one square from each sponsor on every board", () => {
		const sponsors = entryGroups.filter((g) => g.minPerBoard > 0);
		expect(sponsors.map((g) => g.name)).toEqual([
			"CascadiaJS",
			"Fingerprint",
			"INTDEV",
		]);

		for (const board of document.querySelectorAll(".board")) {
			const cells = [...board.querySelectorAll(".cell-text")].map(
				(cell) => cell.textContent,
			);
			for (const sponsor of sponsors) {
				expect(
					cells.some((cell) => sponsor.entries.includes(cell ?? "")),
					`board missing a ${sponsor.name} square`,
				).toBe(true);
			}
		}
	});

	it("shows the SeattleJS logo and BINGO letters on each board", () => {
		const board = document.querySelector(".boards .board");
		expect(board?.querySelector(".board-logo")?.getAttribute("src")).toBe(
			"seattlejs-logo.png",
		);
		expect(board?.querySelector(".bingo-letters")?.textContent).toBe("BINGO");
		expect(board?.classList.contains("has-background")).toBe(false);
	});

	it("shows the sponsor's badge on each sponsor square", () => {
		const badgeBySponsor = new Map(
			entryGroups
				.filter((g) => g.badgeImageUrl)
				.map((g) => [g.name, g.badgeImageUrl]),
		);
		expect([...badgeBySponsor.keys()]).toEqual([
			"CascadiaJS",
			"Fingerprint",
			"INTDEV",
		]);

		for (const cell of document.querySelectorAll(".board .cell")) {
			const text = cell.querySelector(".cell-text")?.textContent ?? "";
			const sponsor = entryGroups.find(
				(g) => g.badgeImageUrl && g.entries.includes(text),
			);
			const badge = cell.querySelector<HTMLImageElement>(".cell-badge");
			if (sponsor) {
				expect(badge?.getAttribute("src")).toBe(sponsor.badgeImageUrl);
				expect(badge?.alt).toBe(sponsor.name);
			} else {
				expect(badge).toBeNull();
			}
		}
	});

	it("renders a card per entry group and can add and remove groups", async () => {
		const legends = () =>
			[...document.querySelectorAll(".entry-group summary")].map((summary) =>
				[...summary.querySelectorAll(".entry-group-name, .chip")]
					.map((part) => part.textContent)
					.join(" · "),
			);
		expect(legends()).toEqual([
			"General · 72 entries · Any number",
			"CascadiaJS · 6 entries · 2 per board",
			"Fingerprint · 5 entries · 2 per board",
			"INTDEV · 10 entries · 2 per board",
		]);

		const addButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Add group",
		);
		addButton?.click();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(legends()).toHaveLength(5);
		expect(legends()[4]).toBe("New group · 0 entries · Any number");
		// A group the user just added starts open, ready to edit.
		expect(
			document.querySelectorAll<HTMLDetailsElement>(".entry-group")[4]?.open,
		).toBe(true);

		const removeButtons = document.querySelectorAll<HTMLButtonElement>(
			".entry-group button",
		);
		removeButtons[4]?.click();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(legends()).toHaveLength(4);
	});

	it("preserves trailing spaces while typing into an entries textarea", async () => {
		const textarea = document.querySelector<HTMLTextAreaElement>(
			'textarea[name="group-0-entries"]',
		);
		expect(textarea).not.toBeNull();
		const original = textarea!.value;
		const withTrailingSpace = `${original}\nHas built `;
		textarea!.value = withTrailingSpace;
		textarea!.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(textarea!.value).toBe(withTrailingSpace);

		// Restore original entries so other tests or state stay clean.
		textarea!.value = original;
		textarea!.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 0));
	});

	it("shows when the boards are out of date until they're generated", async () => {
		const status = () => document.querySelector("[role=status]")?.textContent;
		const title = document.querySelector<HTMLInputElement>(
			'input[name="title"]',
		)!;
		const original = title.value;
		expect(status()).toBe("100 boards, 50 sheets");

		title.value = `${original}!`;
		title.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(status()).toBe(
			"Settings changed. Generate or print to update these boards.",
		);

		document.querySelector<HTMLFormElement>("#settings-form")!.requestSubmit();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(status()).toBe("100 boards, 50 sheets");
		expect(
			document.querySelector(".all-boards .board-title")?.textContent,
		).toBe(`${original}!`);

		title.value = original;
		title.dispatchEvent(new Event("input", { bubbles: true }));
		document.querySelector<HTMLFormElement>("#settings-form")!.requestSubmit();
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
	it("regenerates out-of-date boards before printing", async () => {
		const print = vi.fn();
		vi.stubGlobal("print", print);
		const title = document.querySelector<HTMLInputElement>(
			'input[name="title"]',
		)!;
		const original = title.value;
		const printButton = [...document.querySelectorAll("button")].find(
			(button) => button.textContent === "Print",
		)!;

		title.value = `${original} (printed)`;
		title.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 0));
		printButton.click();
		await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		expect(
			document.querySelector(".all-boards .board-title")?.textContent,
		).toBe(`${original} (printed)`);

		// Up-to-date boards print right away.
		printButton.click();
		expect(print).toHaveBeenCalledTimes(2);

		title.value = original;
		title.dispatchEvent(new Event("input", { bubbles: true }));
		document.querySelector<HTMLFormElement>("#settings-form")!.requestSubmit();
		await new Promise((resolve) => setTimeout(resolve, 0));
		vi.unstubAllGlobals();
	});
});

describe("describeLimits", () => {
	it("describes each kind of per-board limit", async () => {
		const { describeLimits } = await import("../src/components/Settings.tsx");
		expect(describeLimits(0, null)).toBe("Any number");
		expect(describeLimits(1, null)).toBe("1+ per board");
		expect(describeLimits(2, 2)).toBe("2 per board");
		expect(describeLimits(1, 3)).toBe("1–3 per board");
	});
});
