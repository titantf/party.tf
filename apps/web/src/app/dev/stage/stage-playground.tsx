"use client";

// One class at a time on the 3D stage, in TF2's loadout three-quarter view,
// wearing a real hat and holding a real weapon from the item catalog.

import {
	catalogItem,
	fetchCatalog,
	HELD_ORDER,
	type ItemPick,
	type MercSpec,
	outfitFor,
	TF_CLASSES,
	type TfClass,
	UNUSUAL_EFFECT_IDS,
	type UnusualEffectId,
} from "@party.tf/stage";
import {
	type ChangeEvent,
	type MouseEvent,
	useCallback,
	useEffect,
	useState,
} from "react";

import { MercStageView } from "@/components/stage/merc-stage-view";

const ASSET_BASE = "/assets/tf";

/** A cosmetic or two per class, by TF2 definition index. */
const SHOWCASE: Readonly<Record<TfClass, readonly ItemPick[]>> = {
	demoman: [{ defindex: 332 }],
	engineer: [{ defindex: 94 }],
	heavy: [{ defindex: 97 }],
	medic: [{ defindex: 101 }],
	pyro: [{ defindex: 435 }],
	scout: [{ defindex: 126 }, { defindex: 486 }],
	sniper: [{ defindex: 344 }],
	soldier: [{ defindex: 378 }],
	spy: [{ defindex: 55 }],
};

/** The weapon the merc holds, from the slots TF2's loadout picks from. */
type Slot = (typeof HELD_ORDER)[number];

function label(text: string): string {
	return text
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

/** A row of toggle buttons, one pressed: the picked choice. */
function ChoiceGroup<T extends string>({
	choices,
	legend,
	onPick,
	picked,
}: {
	choices: readonly T[];
	legend: string;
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
					{label(id)}
				</button>
			))}
		</fieldset>
	);
}

export function StagePlayground({ first }: { first: TfClass }) {
	const [cls, setCls] = useState<TfClass>(first);
	const [slot, setSlot] = useState<Slot>("primary");
	const [unusual, setUnusual] = useState<UnusualEffectId | "">("");
	const [spec, setSpec] = useState<MercSpec | null>(null);
	const [worn, setWorn] = useState<string[]>([]);
	const pickUnusual = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
		const { value } = event.target;
		setUnusual(UNUSUAL_EFFECT_IDS.find((id) => id === value) ?? "");
	}, []);

	useEffect(() => {
		let live = true;
		const effect = unusual || undefined;
		fetchCatalog(ASSET_BASE, cls)
			.then((catalog) => {
				if (!live) {
					return;
				}
				const outfit = outfitFor(catalog, SHOWCASE[cls], slot);
				setSpec({
					cls,
					items: outfit.items,
					pose: outfit.held ?? slot,
					unusual: effect,
				});
				const names = [...SHOWCASE[cls].map((pick) => pick.defindex)];
				const held = catalog.stock[outfit.held ?? slot];
				if (held !== undefined) {
					names.unshift(held);
				}
				setWorn(names.map((id) => catalogItem(catalog, id)?.n ?? `#${id}`));
			})
			.catch(() => {
				// No catalog: the merc stands in stock.
				if (live) {
					setSpec({ cls, pose: slot, unusual: effect });
					setWorn([]);
				}
			});
		return () => {
			live = false;
		};
	}, [cls, slot, unusual]);

	return (
		<main className="mx-auto grid w-full max-w-5xl gap-4 p-4 md:grid-cols-[1fr_16rem]">
			<div className="aspect-[3/4] w-full overflow-hidden rounded-lg border bg-gradient-to-b from-stone-700 to-stone-900">
				{spec ? (
					<MercStageView
						className="block h-full w-full touch-none"
						label={`${label(cls)} model`}
						spec={spec}
					/>
				) : null}
			</div>
			<aside className="grid content-start gap-4 text-sm">
				<h1 className="font-medium text-lg">Stage</h1>
				<ChoiceGroup
					choices={TF_CLASSES}
					legend="Class"
					onPick={setCls}
					picked={cls}
				/>
				<ChoiceGroup
					choices={HELD_ORDER}
					legend="Holding"
					onPick={setSlot}
					picked={slot}
				/>
				<label className="grid gap-1">
					<span className="text-muted-foreground">Unusual effect</span>
					<select
						className="rounded border bg-background px-2 py-1"
						onChange={pickUnusual}
						value={unusual}
					>
						<option value="">None</option>
						{UNUSUAL_EFFECT_IDS.map((id) => (
							<option key={id} value={id}>
								{label(id)}
							</option>
						))}
					</select>
				</label>
				<div>
					<p className="mb-1 text-muted-foreground">Wearing</p>
					<ul className="list-inside list-disc">
						{worn.map((name) => (
							<li key={name}>{name}</li>
						))}
					</ul>
				</div>
			</aside>
		</main>
	);
}
