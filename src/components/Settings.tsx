import type { Signal } from "@preact/signals";
import type { JSX } from "preact";
import { useCallback, useId } from "preact/hooks";
import type { Settings as SettingsData, SettingsSignals } from "../types.ts";

const gridChoices = new Set<SettingsData["grid"]>(["5x5"]);

interface SettingsProps {
	settings: SettingsSignals;
	onGenerate(): void;
}

export function Settings({ settings, onGenerate }: SettingsProps): JSX.Element {
	return (
		<div class="settings-form">
			<TextField name="title" label="Title" signal={settings.$title} />
			<TextField
				name="description"
				label="Description"
				signal={settings.$description}
			/>
			<TextField
				name="free-space-text"
				label="Free Space text"
				signal={settings.$freeSpaceText}
			/>
			<Choice name="grid" label="Grid" choices={gridChoices} />
			<NumberField
				name="count"
				label="Number of boards"
				signal={settings.$count}
			/>
			<TextField
				name="backgroundImageURL"
				label="Background Image URL"
				signal={settings.$backgroundImageUrl}
			/>
			<EntriesField name="entries" label="Entries" signal={settings.$entries} />
			<div>
				<button onClick={onGenerate}>Generate</button>
			</div>
		</div>
	);
}

interface FieldProps<T> {
	name: string;
	label: string;
	signal: Signal<T> | undefined;
}

function TextField({ name, label, signal }: FieldProps<string>) {
	const id = useId();

	const onInput = useCallback<JSX.InputEventHandler<HTMLInputElement>>(
		(e) => {
			if (!signal) return;
			signal.value = e.currentTarget.value;
		},
		[signal],
	);

	return (
		<div>
			<label for={id}>{label}</label>
			<input type="text" id={id} name={name} value={signal} onInput={onInput} />
		</div>
	);
}

function NumberField({ name, label, signal }: FieldProps<number>) {
	const id = useId();

	const onInput = useCallback<JSX.InputEventHandler<HTMLInputElement>>(
		(e) => {
			if (!signal) return;
			signal.value = e.currentTarget.valueAsNumber;
		},
		[signal],
	);

	return (
		<div>
			<label for={id}>{label}</label>
			<input
				type="number"
				id={id}
				name={name}
				value={signal}
				onInput={onInput}
			/>
		</div>
	);
}

function EntriesField({ name, label, signal }: FieldProps<string[]>) {
	const id = useId();

	const onInput = useCallback<JSX.InputEventHandler<HTMLTextAreaElement>>(
		(e) => {
			if (!signal) return;
			signal.value = e.currentTarget.value.split("\n");
		},
		[signal],
	);

	const value = signal?.value.join("\n") ?? "";

	return (
		<div>
			<label for={id}>{label}</label>
			<textarea
				id={id}
				name={name}
				value={value}
				onInput={onInput}
				rows={10}
				cols={40}
				wrap="off"
			></textarea>
		</div>
	);
}

interface ChoiceProps {
	name: string;
	label: string;
	choices: Set<string>;
}

function Choice({ name, label, choices }: ChoiceProps) {
	const id = useId();

	const options = [...choices].map((choice) => (
		<option key={choice} value={choice}>
			{choice}
		</option>
	));

	return (
		<div>
			<label for={id}>{label}</label>
			<select id={id} name={name}>
				{options}
			</select>
		</div>
	);
}
