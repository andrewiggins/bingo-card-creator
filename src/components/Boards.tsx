import type { FunctionComponent, JSX } from "preact";
import { useMemo } from "preact/hooks";
import { generateBoards, validateBoardSettings } from "../model.ts";
import { memo } from "../utils/memo.ts";
import { Board } from "./Board.tsx";
import type { Boards as BoardsData, Settings } from "../types.ts";

interface BoardsProps {
	settings: Settings;
	rng?: () => number;
}

export const Boards: FunctionComponent<BoardsProps> = memo(function Boards({
	settings,
	rng,
}: BoardsProps) {
	const boardData = useMemo((): BoardsData | undefined => {
		try {
			return generateBoards(settings, rng);
		} catch {
			// Errors are surfaced below via validateBoardSettings
			return undefined;
		}
	}, [settings, rng]);

	const { warnings, errors } = useMemo(
		() => validateBoardSettings(settings),
		[settings],
	);

	if (errors.length > 0) {
		return (
			<div class="error">
				{warnings.map((warning, index) => (
					<p key={index}>{warning}</p>
				))}
				{errors.map((error, index) => (
					<p key={index}>{error}</p>
				))}
			</div>
		);
	}

	if (!boardData) {
		return (
			<div class="error">Error generating board: boardData is undefined</div>
		);
	}

	const boardJsx: JSX.Element[] = [];
	for (let i = 0; i < boardData.boards.length; i++) {
		const board = boardData.boards[i];
		boardJsx.push(
			<Board key={`${board.hash}-${i}`} settings={settings} board={board} />,
		);
	}

	return (
		<>
			{warnings.length > 0 && (
				<div class="warning">
					{warnings.map((warning, index) => (
						<p key={index}>{warning}</p>
					))}
				</div>
			)}
			<div class="boards">{boardJsx}</div>
		</>
	);
});
