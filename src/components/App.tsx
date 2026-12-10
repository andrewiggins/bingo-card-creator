import { useComputed, useSignal } from "@preact/signals";
import type { JSX } from "preact";
import { useCallback, useRef } from "preact/hooks";
import { resetSettings, settings, unsignalSettings } from "../model.ts";
import { Boards } from "./Boards.tsx";
import { PreviewBoards } from "./PreviewBoards.tsx";
import { CardSettings, EntryGroupsField } from "./Settings.tsx";

const initialCommittedSettings = unsignalSettings(settings);

export function App(): JSX.Element {
	// The settings the generated boards were made from. The form can run ahead
	// of these until the user generates again.
	const committed = useSignal(initialCommittedSettings);
	const resetDialog = useRef<HTMLDialogElement>(null);

	const isStale = useComputed(
		() =>
			JSON.stringify(unsignalSettings(settings)) !==
			JSON.stringify(committed.value),
	);
	const setCommittedSettings = (next: typeof initialCommittedSettings) => {
		committed.value = next;
	};

	const onGenerate = useCallback((event: SubmitEvent) => {
		event.preventDefault();
		setCommittedSettings(unsignalSettings(settings));
	}, []);

	const onResetClose = useCallback(() => {
		const dialog = resetDialog.current;
		if (!dialog) return;
		const choice = dialog.returnValue;
		// Esc closes without a value, and browsers differ on clearing the old one.
		dialog.returnValue = "";
		if (choice !== "reset") return;
		resetSettings();
		setCommittedSettings(unsignalSettings(settings));
	}, []);

	const committedSettings = committed.value;
	const sheetCount = Math.ceil(committedSettings.count / 2);

	return (
		<>
			<header class="app-bar setup">
				<div class="brand">
					<span class="brand-mark" aria-hidden="true">
						B
					</span>
					<h1>Bingo Card Generator</h1>
				</div>
				<p class="saved-note">Saved in this browser</p>
				<div class="app-actions">
					<button
						type="button"
						class="button ghost"
						onClick={() => resetDialog.current?.showModal()}
					>
						Reset
					</button>
					<button
						type="submit"
						form="settings-form"
						class={`button ${isStale.value ? "attention" : "secondary"}`}
					>
						Generate {settings.count} boards
					</button>
					<button
						type="button"
						class="button primary"
						onClick={() => window.print()}
					>
						Print {sheetCount} {sheetCount === 1 ? "sheet" : "sheets"}
					</button>
				</div>
			</header>

			<div class="workspace setup">
				<form
					id="settings-form"
					class="settings-panel"
					aria-label="Settings"
					onSubmit={onGenerate}
				>
					<section aria-labelledby="card-heading">
						<h2 id="card-heading">Card</h2>
						<CardSettings settings={settings} />
					</section>
					<section aria-labelledby="squares-heading">
						<h2 id="squares-heading">Squares</h2>
						<EntryGroupsField settings={settings} />
					</section>
				</form>
				<PreviewBoards />
			</div>

			<section class="all-boards" aria-labelledby="all-boards-heading">
				<div class="all-boards-head setup">
					<h2 id="all-boards-heading">All boards</h2>
					<p role="status">
						{isStale.value
							? "Settings changed. Generate to update these boards."
							: `${committedSettings.count} boards, ${sheetCount} ${sheetCount === 1 ? "sheet" : "sheets"}`}
					</p>
				</div>
				<Boards settings={committedSettings} />
			</section>

			<dialog
				ref={resetDialog}
				class="confirm-dialog"
				aria-labelledby="reset-title"
				aria-describedby="reset-desc"
				onClose={onResetClose}
			>
				<h1 id="reset-title">Reset to defaults?</h1>
				<p id="reset-desc">
					This clears your saved title, entries and other settings in this
					browser.
				</p>
				<form method="dialog">
					<button value="cancel" class="button ghost" autofocus>
						Cancel
					</button>
					<button value="reset" class="button danger">
						Reset
					</button>
				</form>
			</dialog>
		</>
	);
}
