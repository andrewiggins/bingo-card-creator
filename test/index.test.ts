import { beforeAll, describe, expect, it } from "vitest";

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
});
