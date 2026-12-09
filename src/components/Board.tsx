import type { JSX } from "preact";
import { useResizeText } from "../utils/useResizeText.ts";
import type { Board as BoardData, Settings } from "../types.ts";

interface BoardProps {
	settings: Settings;
	board: BoardData;
}

export function Board({ settings, board }: BoardProps): JSX.Element {
	let gridComponent;
	if (settings.grid === "5x5") {
		gridComponent = (
			<TwentyFiveGrid board={board} isHumanBingo={settings.humanBingo} />
		);
	} else if (settings.grid === "36-bingo") {
		gridComponent = (
			<ThirtySixGrid board={board} isHumanBingo={settings.humanBingo} />
		);
	} else {
		throw new Error(`Unknown grid type: ${settings.grid}`);
	}

	return (
		<div
			class="board"
			style={{
				"--board-background-image": `url(${settings.backgroundImageUrl})`,
			}}
		>
			<h2 class="board-title">{settings.title}</h2>
			<p class="board-desc">{settings.description}</p>
			<div class="grid-wrapper">{gridComponent}</div>
			<div class="board-footer">
				<sub class="board-hash">ID: {board.hash}</sub>
			</div>
		</div>
	);
}

interface GridProps {
	board: BoardData;
	isHumanBingo: boolean;
}

function TwentyFiveGrid({ board, isHumanBingo }: GridProps) {
	const rows = [0, 1, 2, 3, 4];
	const cols = [0, 1, 2, 3, 4];

	return (
		<table class={`grid twenty-five-grid ${isHumanBingo ? "human-bingo" : ""}`}>
			<tbody>
				{rows.map((row) => (
					<tr key={row} class="row">
						{cols.map((col) => {
							const index = row * rows.length + col;
							const entry = board.entries[index];
							return (
								<Cell
									key={entry}
									entry={entry}
									isFreeSpace={index === board.freeSpaceIndex}
									isHumanBingo={isHumanBingo}
								/>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	);
}

interface CellProps {
	entry: string;
	isFreeSpace: boolean;
	isHumanBingo: boolean;
}

function Cell({ entry, isFreeSpace, isHumanBingo }: CellProps) {
	const [ref, fontSize] = useResizeText(entry, isHumanBingo ? 3 : 5);

	return (
		<td class={`cell ${isFreeSpace ? "free-space" : ""}`}>
			<span class="cell-text" style={{ fontSize }} ref={ref}>
				{entry}
			</span>
			{isHumanBingo && (
				<>
					<br />
					<br />
				</>
			)}
		</td>
	);
}

export function ThirtySixGrid(_props: GridProps): JSX.Element {
	throw new Error("Not implemented");
}
