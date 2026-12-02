"use client";

// One merc's loadout from his class's item catalog: a weapon for each slot
// (stock when none is picked), up to three cosmetics, and which weapon is
// in his hands. A picked item keeps its paint and unusual effect while the
// rest of the loadout changes.

import {
	type ClassCatalog,
	HELD_ORDER,
	type HeldSlot,
	type LoadoutItem,
	loadoutItemSchema,
	type SceneMerc,
} from "@party.tf/stage";
import { type ChangeEvent, useCallback, useMemo } from "react";

import { ChoiceGroup } from "@/components/stage/choice-group";
import { useClassCatalog } from "@/components/stage/use-class-catalog";

/** The cosmetic rows: a merc wears three at most, as in TF2's loadout. */
const COSMETIC_ROWS = ["cosmetic-1", "cosmetic-2", "cosmetic-3"] as const;
const NONE = "";

type LoadoutSlot = LoadoutItem["slot"];
const LOADOUT_SLOTS = loadoutItemSchema.shape.slot.options;

interface Choice {
	defindex: number;
	name: string;
}

/** The catalog's items per loadout slot, by name. */
function choicesBySlot(
	catalog: ClassCatalog
): Partial<Record<LoadoutSlot, Choice[]>> {
	const out: Partial<Record<LoadoutSlot, Choice[]>> = {};
	for (const [defindex, entry] of Object.entries(catalog.items)) {
		const slot = LOADOUT_SLOTS.find((each) => each === entry.s);
		if (slot) {
			out[slot] = [
				...(out[slot] ?? []),
				{ defindex: Number(defindex), name: entry.n },
			];
		}
	}
	for (const list of Object.values(out)) {
		list.sort((a, b) => a.name.localeCompare(b.name));
	}
	return out;
}

function ItemSelect({
	choices,
	empty,
	label,
	onPick,
	picked,
}: {
	choices: readonly Choice[];
	/** What no pick reads as: stock, or nothing worn. */
	empty: string;
	label: string;
	onPick: (defindex: number | null) => void;
	picked: number | undefined;
}) {
	const pick = useCallback(
		(event: ChangeEvent<HTMLSelectElement>) => {
			const { value } = event.target;
			onPick(value === NONE ? null : Number(value));
		},
		[onPick]
	);
	return (
		<label className="grid grid-cols-[5rem_1fr] items-center gap-1">
			<span className="text-muted-foreground">{label}</span>
			<select
				className="min-w-0 rounded border bg-background px-1 py-0.5"
				onChange={pick}
				value={picked === undefined ? NONE : String(picked)}
			>
				<option value={NONE}>{empty}</option>
				{choices.map((choice) => (
					<option key={choice.defindex} value={choice.defindex}>
						{choice.name}
					</option>
				))}
			</select>
		</label>
	);
}

export function LoadoutPicker({
	merc,
	onHeld,
	onLoadout,
}: {
	merc: SceneMerc;
	onHeld: (held: HeldSlot | null) => void;
	onLoadout: (loadout: readonly LoadoutItem[]) => void;
}) {
	const catalog = useClassCatalog(merc.cls);
	const choices = useMemo(
		() => (catalog ? choicesBySlot(catalog) : {}),
		[catalog]
	);
	const { loadout } = merc;
	const cosmetics = loadout.filter((item) => item.slot === "cosmetic");

	/** The loadout with one weapon slot's pick replaced (null: stock). */
	const pickWeapon = (slot: HeldSlot) => (defindex: number | null) =>
		onLoadout([
			...loadout.filter((item) => item.slot !== slot),
			...(defindex === null ? [] : [{ defindex, slot }]),
		]);

	/** The loadout with the n-th cosmetic replaced (null: taken off). */
	const pickCosmetic = (n: number) => (defindex: number | null) => {
		const worn = [...cosmetics];
		const before = worn[n];
		if (defindex === null) {
			worn.splice(n, 1);
		} else if (before?.defindex !== defindex) {
			worn[n] = { defindex, slot: "cosmetic" };
		}
		onLoadout([
			...loadout.filter((item) => item.slot !== "cosmetic"),
			...worn,
		]);
	};

	if (!catalog) {
		return (
			<p className="text-muted-foreground">
				No item catalog for this class: he stands in stock.
			</p>
		);
	}
	const stockName = (slot: HeldSlot) => {
		const defindex = catalog.stock[slot];
		const name =
			defindex === undefined ? undefined : catalog.items[defindex]?.n;
		return name ? `Stock: ${name}` : "Stock";
	};
	// Every worn cosmetic, and one empty row to add the next.
	const cosmeticRows = COSMETIC_ROWS.slice(0, cosmetics.length + 1);

	return (
		<fieldset className="grid gap-1" data-loadout={merc.id}>
			<legend className="mb-1 text-muted-foreground">Loadout</legend>
			{HELD_ORDER.map((slot) => (
				<ItemSelect
					choices={choices[slot] ?? []}
					empty={stockName(slot)}
					key={slot}
					label={slot.charAt(0).toUpperCase() + slot.slice(1)}
					onPick={pickWeapon(slot)}
					picked={loadout.find((item) => item.slot === slot)?.defindex}
				/>
			))}
			{cosmeticRows.map((row, n) => (
				<ItemSelect
					choices={choices.cosmetic ?? []}
					empty="Nothing"
					key={row}
					label={`Cosmetic ${n + 1}`}
					onPick={pickCosmetic(n)}
					picked={cosmetics[n]?.defindex}
				/>
			))}
			<ChoiceGroup
				choices={HELD_ORDER}
				legend="Holding"
				onPick={onHeld}
				picked={merc.held ?? "primary"}
			/>
		</fieldset>
	);
}
