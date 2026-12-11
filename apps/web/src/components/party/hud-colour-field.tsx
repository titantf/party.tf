// A colour choice: the swatches, a free colour (picker and #rrggbb field),
// and TF2's own colour back. Used for the theme, a panel and a setting.

import { hexColourSchema } from "@party.tf/hud";
import { useEffect, useRef } from "react";

import { CommitField } from "./hud-fields";
import { SWATCHES } from "./hud-look";
import { Pick } from "./parts";

const SHORT_HEX = 7;

/**
 * The browser's colour picker. It reports a colour once, when the picker
 * closes (the "change" event), so one pick is one step of undo.
 */
function Wheel({
	label,
	onPick,
	value,
}: {
	label: string;
	onPick: (hex: string) => void;
	value: string | undefined;
}) {
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => {
		const input = ref.current;
		if (!input) {
			return;
		}
		const picked = () => onPick(input.value);
		input.addEventListener("change", picked);
		return () => input.removeEventListener("change", picked);
	}, [onPick]);
	return (
		<input
			aria-label={`${label}: any colour`}
			className="pt-hb-colour__wheel"
			defaultValue={(value ?? "#ffffff").slice(0, SHORT_HEX)}
			ref={ref}
			type="color"
		/>
	);
}

export function ColourField({
	label,
	onChange,
	tf2,
	value,
}: {
	label: string;
	onChange: (hex: string | undefined) => void;
	/** The colour TF2 gives it, as CSS, shown on the "TF2" swatch. */
	tf2: string | undefined;
	value: string | undefined;
}) {
	const lower = value?.toLowerCase();
	return (
		<div className="pt-hb-colour">
			<div className="pt-hud__inks">
				<Pick
					aria-label={`${label}: TF2's own`}
					className="pt-hb-colour__tf2"
					on={value === undefined}
					onClick={() => onChange(undefined)}
					style={tf2 ? { background: tf2 } : undefined}
					title="TF2's own"
				>
					TF2
				</Pick>
				{SWATCHES.map((swatch) => (
					<Pick
						aria-label={`${label}: ${swatch.name}`}
						key={swatch.hex}
						on={lower === swatch.hex}
						onClick={() => onChange(swatch.hex)}
						style={{ background: swatch.hex }}
						title={swatch.name}
					/>
				))}
				<Wheel
					key={value ?? "tf2"}
					label={label}
					onPick={onChange}
					value={value}
				/>
			</div>
			<CommitField
				label={label}
				onCommit={(text) => {
					if (text === "") {
						onChange(undefined);
						return;
					}
					const hex = text.startsWith("#") ? text : `#${text}`;
					const checked = hexColourSchema.safeParse(hex);
					if (!checked.success) {
						return checked.error.issues[0]?.message ?? "Use #rrggbb";
					}
					onChange(checked.data.toLowerCase());
				}}
				value={value ?? ""}
			/>
		</div>
	);
}
