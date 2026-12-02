"use client";

// A row of toggle buttons with one pressed: the picked choice. Used by the
// stage's dev pages.

import { type MouseEvent, useCallback } from "react";

const WORD_BREAKS = /[-_]/;

/** "three-quarter" -> "Three Quarter". */
export function label(text: string): string {
	return text
		.split(WORD_BREAKS)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

export function ChoiceGroup<T extends string>({
	choices,
	legend,
	name = label,
	onPick,
	picked,
}: {
	choices: readonly T[];
	legend: string;
	/** What a choice reads as; its id in title case by default. */
	name?: (choice: T) => string;
	onPick: (choice: T) => void;
	picked: T;
}) {
	const pick = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const wanted = event.currentTarget.dataset.choice;
			const choice = choices.find((entry) => entry === wanted);
			if (choice) {
				onPick(choice);
			}
		},
		[choices, onPick]
	);
	return (
		<fieldset className="grid grid-cols-3 gap-1">
			<legend className="mb-1 text-muted-foreground">{legend}</legend>
			{choices.map((id) => (
				<button
					aria-pressed={id === picked}
					className="rounded border px-2 py-1 aria-pressed:bg-foreground aria-pressed:text-background"
					data-choice={id}
					key={id}
					onClick={pick}
					type="button"
				>
					{name(id)}
				</button>
			))}
		</fieldset>
	);
}
