// The small controls of the builder's side panel: a group on a darker fill,
// a text field that takes its value on Enter or when you leave it (and says
// why a value cannot be used), and a number field kept inside its bounds.

import { cn } from "@party.tf/ui/lib/utils";
import { type ReactNode, useEffect, useId, useState } from "react";

/** A group of controls on a darker fill, with its heading. */
export function Group({
	aside,
	children,
	title,
}: {
	aside?: ReactNode;
	children: ReactNode;
	title: string;
}) {
	return (
		<section className="pt-hb-group">
			<header>
				<h3>{title}</h3>
				{aside}
			</header>
			{children}
		</section>
	);
}

/**
 * A text field that applies on Enter or blur. `onCommit` gives back why the
 * text cannot be used, or nothing when it was applied.
 */
export function CommitField({
	label,
	onCommit,
	value,
	wide,
}: {
	label: string;
	onCommit: (text: string) => string | undefined;
	value: string;
	wide?: boolean;
}) {
	const id = useId();
	const [text, setText] = useState(value);
	const [problem, setProblem] = useState<string | undefined>();

	useEffect(() => {
		setText(value);
		setProblem(undefined);
	}, [value]);

	function commit() {
		if (text === value) {
			setProblem(undefined);
			return;
		}
		setProblem(onCommit(text.trim()));
	}

	return (
		<label className={cn("pt-hb-field", wide && "is-wide")} htmlFor={id}>
			<span>{label}</span>
			<input
				aria-invalid={problem ? true : undefined}
				className="pt-input"
				id={id}
				onBlur={commit}
				onChange={(event) => setText(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Enter") {
						commit();
					}
					if (event.key === "Escape") {
						setText(value);
						setProblem(undefined);
					}
				}}
				spellCheck={false}
				value={text}
			/>
			{problem ? <small role="alert">{problem}</small> : null}
		</label>
	);
}

/** A whole or decimal number between bounds; empty puts TF2's value back. */
export function NumberField({
	label,
	max,
	min,
	onChange,
	placeholder,
	step = 1,
	value,
}: {
	label: string;
	max?: number;
	min?: number;
	onChange: (value: number | undefined) => void;
	placeholder?: string;
	step?: number;
	value: number | undefined;
}) {
	return (
		<CommitField
			label={label}
			onCommit={(text) => {
				if (text === "") {
					onChange(undefined);
					return;
				}
				const number = Number(text);
				if (!Number.isFinite(number)) {
					return "Use a number";
				}
				if (step >= 1 && !Number.isInteger(number)) {
					return "Use a whole number";
				}
				if (
					(min !== undefined && number < min) ||
					(max !== undefined && number > max)
				) {
					return `Use ${min ?? "any"} to ${max ?? "any"}`;
				}
				onChange(number);
			}}
			value={value === undefined ? (placeholder ?? "") : String(value)}
		/>
	);
}
