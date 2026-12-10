import type { Signal } from "@preact/signals";
import type { JSX } from "preact";
import { useCallback, useId } from "preact/hooks";
import { MAX_BOARD_COUNT } from "../constants.ts";
import { createEntryGroup } from "../model.ts";
import type {
	EntryGroup,
	Settings as SettingsData,
	SettingsSignals,
} from "../types.ts";
import type { DeepSignal } from "deepsignal";

const gridChoices = new Set<SettingsData["grid"]>(["5x5"]);

interface SettingsProps {
	settings: SettingsSignals;
	onGenerate(): void;
	onReset(): void;
}

export function Settings({
	settings,
	onGenerate,
	onReset,
}: SettingsProps): JSX.Element {
	return (
		<div class="settings-form">
			<CardSettings settings={settings} />
			<EntryGroupsField settings={settings} />
			<SettingsActions onGenerate={onGenerate} onReset={onReset} />
		</div>
	);
}

export function CardSettings({
	settings,
}: {
	settings: SettingsSignals;
}): JSX.Element {
	return (
		<div class="card-settings">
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
				min={1}
				max={MAX_BOARD_COUNT}
				signal={settings.$count}
			/>
			<TextField
				name="backgroundImageURL"
				label="Background Image URL"
				signal={settings.$backgroundImageUrl}
			/>
			<TextField
				name="logoImageURL"
				label="Logo Image URL"
				signal={settings.$logoImageUrl}
			/>
		</div>
	);
}

export function SettingsActions({
	onGenerate,
	onReset,
}: Omit<SettingsProps, "settings">): JSX.Element {
	return (
		<>
			<div class="settings-actions">
				<button type="button" onClick={onGenerate}>
					Generate
				</button>
				<button type="button" onClick={onReset}>
					Reset to defaults
				</button>
			</div>
			<p class="field-help">Your settings are saved in this browser.</p>
		</>
	);
}

interface FieldProps<T> {
	name: string;
	label: string;
	signal: Signal<T> | undefined;
}

export function TextField({
	name,
	label,
	signal,
}: FieldProps<string>): JSX.Element {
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

interface NumberFieldProps<T extends number | null> extends FieldProps<T> {
	min?: number;
	max?: number;
	placeholder?: string;
}

export function NumberField({
	name,
	label,
	signal,
	min,
	max,
}: NumberFieldProps<number>): JSX.Element {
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
				min={min}
				max={max}
				value={signal}
				onInput={onInput}
			/>
		</div>
	);
}

/** A number input where an empty value means `null` (e.g. "no limit"). */
function OptionalNumberField({
	name,
	label,
	signal,
	min,
	placeholder,
}: NumberFieldProps<number | null>) {
	const id = useId();

	const onInput = useCallback<JSX.InputEventHandler<HTMLInputElement>>(
		(e) => {
			if (!signal) return;
			const value = e.currentTarget.valueAsNumber;
			signal.value = Number.isNaN(value) ? null : value;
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
				min={min}
				placeholder={placeholder}
				value={signal?.value ?? ""}
				onInput={onInput}
			/>
		</div>
	);
}

interface EntryGroupsFieldProps {
	settings: SettingsSignals;
}

export function EntryGroupsField({
	settings,
}: EntryGroupsFieldProps): JSX.Element {
	const groups = settings.entryGroups;

	return (
		<div class="entry-groups">
			<h3>Entries</h3>
			<p class="field-help">
				Put entries in groups to control how many squares from each group appear
				on every board. For example, give each sponsor its own group with a
				minimum of 1.
			</p>
			{groups.map((group, index) => (
				<EntryGroupField
					key={group.id}
					group={group}
					index={index}
					canRemove={groups.length > 1}
					onRemove={() => groups.splice(index, 1)}
				/>
			))}
			<div>
				<button
					type="button"
					onClick={() => groups.push(createEntryGroup({ name: "New group" }))}
				>
					Add group
				</button>
			</div>
		</div>
	);
}

interface EntryGroupFieldProps {
	group: DeepSignal<EntryGroup>;
	index: number;
	canRemove: boolean;
	onRemove(): void;
}

function EntryGroupField({
	group,
	index,
	canRemove,
	onRemove,
}: EntryGroupFieldProps) {
	const entryCount = group.entries.filter(
		(entry) => entry.trim() !== "",
	).length;
	const name = group.name.trim() || `Group ${index + 1}`;

	return (
		<fieldset class="entry-group">
			<legend>
				{name} ({entryCount} {entryCount === 1 ? "entry" : "entries"})
			</legend>
			<TextField
				name={`group-${index}-name`}
				label="Group name"
				signal={group.$name}
			/>
			<div class="entry-group-badge">
				<TextField
					name={`group-${index}-badge`}
					label="Badge image URL (optional)"
					signal={group.$badgeImageUrl}
				/>
				{group.badgeImageUrl && (
					<img
						class="entry-group-badge-preview"
						src={group.badgeImageUrl}
						alt={`${name} badge preview`}
					/>
				)}
			</div>
			<div class="entry-group-limits">
				<NumberField
					name={`group-${index}-min`}
					label="Min squares per board"
					min={0}
					signal={group.$minPerBoard}
				/>
				<OptionalNumberField
					name={`group-${index}-max`}
					label="Max squares per board"
					min={0}
					placeholder="No limit"
					signal={group.$maxPerBoard}
				/>
			</div>
			<EntriesField
				name={`group-${index}-entries`}
				label="Entries (one per line)"
				signal={group.$entries}
			/>
			{canRemove && (
				<div>
					<button type="button" onClick={onRemove}>
						Remove group
					</button>
				</div>
			)}
		</fieldset>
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
				rows={Math.min(10, Math.max(4, (signal?.value.length ?? 0) + 1))}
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
