// The nine classes as the screens show them: a name, the emblem coin, and
// a row of coins to pick one from.

import { TF_CLASSES, type TfClass } from "@party.tf/stage";

import { Pick } from "./parts";
import { Pic } from "./pic";

const NAMES: Readonly<Record<TfClass, string>> = {
	demoman: "Demoman",
	engineer: "Engineer",
	heavy: "Heavy",
	medic: "Medic",
	pyro: "Pyro",
	scout: "Scout",
	sniper: "Sniper",
	soldier: "Soldier",
	spy: "Spy",
};

/** The classes in TF2's own order, Scout to Spy. */
export const CLASSES: readonly { id: TfClass; name: string }[] = TF_CLASSES.map(
	(id) => ({ id, name: NAMES[id] })
);

export function classTitle(cls: TfClass): string {
	return NAMES[cls];
}

/** A class's emblem coin. */
export function ClassCoin({
	className,
	cls,
	eager,
}: {
	className?: string;
	cls: TfClass;
	eager?: boolean;
}) {
	return (
		<Pic
			alt=""
			className={className}
			eager={eager}
			kind="class"
			src={`/assets/tf2/class-${cls}.png`}
		/>
	);
}

/** Nine coins in a row: a class is picked by its emblem, as in TF2. The
 * coin itself is the button (.pt-coins); className places the row. */
export function ClassPicker({
	at,
	className,
	onPick,
}: {
	at: TfClass;
	className: string;
	onPick: (cls: TfClass) => void;
}) {
	return (
		<fieldset aria-label="Class" className={`pt-coins ${className}`}>
			{CLASSES.map((entry) => (
				<Pick
					aria-label={entry.name}
					key={entry.id}
					on={entry.id === at}
					onClick={() => onPick(entry.id)}
					title={entry.name}
				>
					<ClassCoin cls={entry.id} />
				</Pick>
			))}
		</fieldset>
	);
}
