// Every element of the screen, grouped by what it is: a row picks it, the
// eye beside it hides or shows it in the HUD. Elements TF2 only shows at
// run time are marked. The picked element opens to list its parts.

import { cn } from "@party.tf/ui/lib/utils";
import { Group } from "./hud-fields";
import {
	type BoardElement,
	type BoardPanel,
	flippedVisible,
	offByDefault,
} from "./hud-frames";
import { sameTarget, setVisible, type Target } from "./hud-layout";
import { ELEMENT_GROUPS } from "./hud-look";
import type { Edit } from "./hud-state";

function Row({
	edit,
	nested,
	onPick,
	panel,
	selected,
}: {
	edit: (change: Edit) => void;
	nested?: boolean;
	onPick: (target: Target) => void;
	panel: BoardPanel;
	selected: Target | undefined;
}) {
	const on = sameTarget(panel.target, selected);
	const classes = ["pt-hb-item", on ? "is-on" : "", nested ? "is-part" : ""];
	return (
		<li className={classes.join(" ").trim()}>
			<button
				aria-pressed={on}
				className="pt-hb-item__name"
				onClick={() => onPick(panel.target)}
				type="button"
			>
				{panel.def.name}
				{offByDefault(panel) ? <small>Off until shown</small> : null}
			</button>
			<button
				aria-label={
					panel.shown ? `Hide ${panel.def.name}` : `Show ${panel.def.name}`
				}
				aria-pressed={panel.shown}
				className={cn("pt-hb-eye", panel.shown && "is-shown")}
				onClick={() =>
					edit((current) =>
						setVisible(current, panel.target, flippedVisible(panel, current))
					)
				}
				title={panel.shown ? "Shown" : "Hidden"}
				type="button"
			>
				<svg aria-hidden="true" viewBox="0 0 24 24">
					<path d="M12 5c5 0 9 4 10.5 7C21 15 17 19 12 19S3 15 1.5 12C3 9 7 5 12 5zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" />
				</svg>
			</button>
		</li>
	);
}

export function ElementList({
	edit,
	elements,
	onPick,
	selected,
}: {
	edit: (change: Edit) => void;
	elements: readonly BoardElement[];
	onPick: (target: Target) => void;
	selected: Target | undefined;
}) {
	return (
		<>
			{ELEMENT_GROUPS.map((group) => {
				const members = elements.filter((element) =>
					group.kinds.includes(element.def.kind)
				);
				if (members.length === 0) {
					return null;
				}
				return (
					<Group key={group.name} title={group.name}>
						<ul className="pt-hb-items">
							{members.flatMap((element) => [
								<Row
									edit={edit}
									key={element.def.id}
									onPick={onPick}
									panel={element}
									selected={selected}
								/>,
								...(selected?.element === element.def.id
									? element.parts.map((part) => (
											<Row
												edit={edit}
												key={`${element.def.id}.${part.def.id}`}
												nested
												onPick={onPick}
												panel={part}
												selected={selected}
											/>
										))
									: []),
							])}
						</ul>
					</Group>
				);
			})}
		</>
	);
}
