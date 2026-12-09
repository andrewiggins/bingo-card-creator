import type { JSX } from "preact";
import { useCallback, useState } from "preact/hooks";
import { settings, unsignalSettings } from "../model.ts";
import { Boards } from "./Boards.tsx";
import { PreviewBoards } from "./PreviewBoards.tsx";
import { Settings } from "./Settings.tsx";

const initialCommittedSettings = unsignalSettings(settings);

export function App(): JSX.Element {
	const [committedSettings, setCommittedSettings] = useState(
		initialCommittedSettings,
	);

	const onGenerate = useCallback(() => {
		setCommittedSettings(unsignalSettings(settings));
	}, []);

	return (
		<>
			<div class="setup">
				<h1>Bingo Card Generator</h1>
				<h2>Settings</h2>
				<Settings settings={settings} onGenerate={onGenerate} />
				<PreviewBoards />
			</div>
			<h2>Boards</h2>
			<Boards settings={committedSettings} />
		</>
	);
}
