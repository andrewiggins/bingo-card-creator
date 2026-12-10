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
				isUrl
			/>
			<TextField
				name="logoImageURL"
				label="Logo Image URL"
				signal={settings.$logoImageUrl}
				isUrl
			/>
		</div>
	);
}

interface FieldProps<T> {
	name: string;
	label: string;
	signal: Signal<T> | undefined;
}

interface TextFieldProps extends FieldProps<string> {
	/** Turns off spellcheck and autocorrect, which only get in the way of URLs. */
	isUrl?: boolean;
}

export function TextField({
	name,
	label,
	signal,
	isUrl = false,
}: TextFieldProps): JSX.Element {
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
			<input
				type="text"
				id={id}
				name={name}
				value={signal}
				onInput={onInput}
				{...(isUrl
					? {
							spellcheck: false,
							autocapitalize: "none",
							autocorrect: "off",
							inputMode: "url",
						}
					: {})}
			/>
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

/** Groups added in this session start open so their fields are ready to edit. */
const openOnMount = new Set<string>();

export function EntryGroupsField({
	settings,
}: EntryGroupsFieldProps): JSX.Element {
	const groups = settings.entryGroups;

	const onAdd = () => {
		const group = createEntryGroup({ name: "New group" });
		openOnMount.add(group.id);
		groups.push(group);
	};

	return (
		<div class="entry-groups">
			<p class="field-help">
				Each group sets how many of its squares appear on every board. Give each
				sponsor its own group, with its logo as the badge.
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
				<button type="button" class="add-group" onClick={onAdd}>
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

/** Describes a group's per-board limits, like "2 per board" or "Any number". */
export function describeLimits(min: number, max: number | null): string {
	if (max === null) return min > 0 ? `${min}+ per board` : "Any number";
	if (min === max) return `${min} per board`;
	return `${min}–${max} per board`;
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
		<details class="entry-group" open={openOnMount.has(group.id)}>
			<summary>
				<span class="entry-group-name">{name}</span>
				<span class="entry-group-meta">
					<span class="chip">
						{entryCount} {entryCount === 1 ? "entry" : "entries"}
					</span>
					<span class="chip">
						{describeLimits(group.minPerBoard, group.maxPerBoard)}
					</span>
				</span>
				{group.badgeImageUrl && (
					<img
						class="entry-group-summary-badge"
						src={group.badgeImageUrl}
						alt=""
					/>
				)}
			</summary>
			<div class="entry-group-body">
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
						isUrl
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
						<button type="button" class="remove-group" onClick={onRemove}>
							Remove group
						</button>
					</div>
				)}
			</div>
		</details>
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
