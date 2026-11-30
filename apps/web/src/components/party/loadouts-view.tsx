"use client";

// Loadouts: pick a class, fill the slots from the TF2 item catalog, choose
// the light, and share the result. The merc is the real class model in the
// real items, on the shared stage. The address always holds the loadout, so
// a copied link opens the same merc for anyone.

import {
	type ItemPick,
	LIGHT_IDS,
	LIGHTS,
	type LightId,
	type MercSpec,
	outfitFor,
	type TfClass,
	UNUSUAL_EFFECT_IDS,
	type UnusualEffectId,
} from "@party.tf/stage";
import { useEffect, useMemo, useState } from "react";

import { CLASSES, LOADOUTS } from "./example-data";
import { LoadoutCard } from "./loadout-card";
import {
	isWeaponSlot,
	type Kit,
	kitPicks,
	poolFor,
	SLOTS,
	type SlotId,
	slotPick,
	starterKit,
	tileItem,
	type WeaponSlot,
} from "./loadout-kit";
import { MAX_LOADOUT_NAME, readLoadout, writeLoadout } from "./loadout-link";
import { LoadoutPack } from "./loadout-pack";
import { MercBooth } from "./merc-booth";
import { Brief, Flag, Glyph, ItemTile, Rule } from "./parts";
import { Pic } from "./pic";
import { useCatalog } from "./use-catalog";

const COPIED_MS = 2000;

/** "burning-flames" as "Burning Flames". */
function effectName(id: UnusualEffectId): string {
	return id
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

export function LoadoutsView() {
	const [cls, setCls] = useState<TfClass>("soldier");
	// Null while the class still wears what it walked in with.
	const [edited, setEdited] = useState<Kit | null>(null);
	const [slot, setSlot] = useState<SlotId>("primary");
	const [held, setHeld] = useState<WeaponSlot>("primary");
	const [light, setLight] = useState<LightId>("studio");
	const [effect, setEffect] = useState<UnusualEffectId | "">("");
	const [name, setName] = useState("");
	const [linked, setLinked] = useState(false);
	const [copied, setCopied] = useState(false);

	const catalog = useCatalog(cls);
	const kit = useMemo(
		() => edited ?? (catalog.catalog ? starterKit(catalog.catalog, cls) : {}),
		[catalog.catalog, cls, edited]
	);
	const pool = useMemo(
		() => (catalog.catalog ? poolFor(catalog.catalog, slot) : []),
		[catalog.catalog, slot]
	);
	const spec = useMemo((): MercSpec => {
		const unusual = effect || undefined;
		if (!catalog.catalog) {
			return { cls, pose: held, unusual };
		}
		const outfit = outfitFor(catalog.catalog, kitPicks(kit), held);
		return { cls, items: outfit.items, pose: outfit.held ?? held, unusual };
	}, [catalog.catalog, cls, effect, held, kit]);

	// A link that names a loadout opens it.
	useEffect(() => {
		const link = readLoadout(window.location.search);
		if (link) {
			setCls(link.cls);
			setEdited(link.kit);
			setHeld(link.held);
			setSlot(link.held);
			setLight(link.light);
			setEffect(link.effect);
			setName(link.name);
		}
		setLinked(true);
	}, []);

	// From then on the address follows every change.
	const link = writeLoadout({ cls, effect, held, kit: edited, light, name });
	useEffect(() => {
		if (linked) {
			window.history.replaceState(null, "", `?${link}`);
		}
	}, [link, linked]);

	useEffect(() => {
		if (!copied) {
			return;
		}
		const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
		return () => window.clearTimeout(timer);
	}, [copied]);

	const clsName = CLASSES.find((entry) => entry.id === cls)?.name ?? "";
	const slotName = SLOTS.find((entry) => entry.id === slot)?.name ?? "";

	function pickClass(next: TfClass) {
		setCls(next);
		setEdited(null);
		setSlot("primary");
		setHeld("primary");
	}

	function openSlot(next: SlotId) {
		setSlot(next);
		if (isWeaponSlot(next)) {
			setHeld(next);
		}
	}

	function wear(pick: ItemPick | undefined) {
		const next = { ...kit };
		if (pick) {
			next[slot] = pick;
		} else {
			delete next[slot];
		}
		setEdited(next);
	}

	async function copyLink() {
		const { origin, pathname } = window.location;
		await navigator.clipboard.writeText(`${origin}${pathname}?${link}`);
		setCopied(true);
	}

	return (
		<>
			<Brief label="Public loadouts" value="18,204">
				Pick a class, fill the slots and choose the light. Copy the link and
				anyone can open the same merc, change it and pass it on.
			</Brief>

			<fieldset aria-label="Class" className="pt-lo__classes pt-picks">
				{CLASSES.map((entry) => (
					<button
						aria-pressed={entry.id === cls}
						className={entry.id === cls ? "is-on" : ""}
						key={entry.id}
						onClick={() => pickClass(entry.id)}
						type="button"
					>
						<Pic
							alt=""
							kind="class"
							src={`/assets/tf2/class-${entry.id}.png`}
						/>
						{entry.name}
					</button>
				))}
			</fieldset>

			<section className="pt-lo">
				<div className="pt-lo__stage" data-light={light}>
					<MercBooth
						label={`${clsName} in this loadout`}
						light={light}
						spec={spec}
					/>
					<p className="pt-lo__hint">Drag to turn</p>
					<div className="pt-lo__lights">
						<span>Light</span>
						<div className="pt-picks">
							{LIGHT_IDS.map((id) => (
								<button
									aria-pressed={id === light}
									className={id === light ? "is-on" : ""}
									key={id}
									onClick={() => setLight(id)}
									type="button"
								>
									{LIGHTS[id].name}
								</button>
							))}
						</div>
					</div>
				</div>

				<div className="pt-lo__kit pt-panel">
					<label className="pt-field">
						<span>Loadout name</span>
						<input
							className="pt-input"
							maxLength={MAX_LOADOUT_NAME}
							onChange={(event) => setName(event.target.value)}
							placeholder={`Name this ${clsName}`}
							value={name}
						/>
					</label>
					<ul className="pt-lo__slots">
						{SLOTS.map((entry) => {
							const pick = slotPick(catalog.catalog, kit, entry.id);
							const item = pick
								? catalog.catalog?.items[String(pick.defindex)]
								: undefined;
							return (
								<li key={entry.id}>
									<button
										aria-pressed={entry.id === slot}
										className={
											entry.id === slot ? "is-on pt-lo__slot" : "pt-lo__slot"
										}
										onClick={() => openSlot(entry.id)}
										type="button"
									>
										{item ? (
											<ItemTile item={tileItem(item, pick)} size={56} />
										) : (
											<span className="pt-item pt-item--empty">
												<Glyph name="plus" />
											</span>
										)}
										<span>
											<small>
												{entry.name}
												{entry.id === held ? ", in hand" : ""}
											</small>
											<b className={item ? "pt-q-unique" : ""}>
												{item?.n ?? "Empty"}
											</b>
										</span>
									</button>
								</li>
							);
						})}
					</ul>
					<label className="pt-field">
						<span>Unusual effect</span>
						<select
							className="pt-input"
							onChange={(event) =>
								setEffect(
									UNUSUAL_EFFECT_IDS.find((id) => id === event.target.value) ??
										""
								)
							}
							value={effect}
						>
							<option value="">None</option>
							{UNUSUAL_EFFECT_IDS.map((id) => (
								<option key={id} value={id}>
									{effectName(id)}
								</option>
							))}
						</select>
					</label>
					<div className="pt-lo__actions">
						<button className="pt-btn pt-btn--tool" type="button">
							Save loadout
						</button>
						<button
							className="pt-btn pt-btn--row"
							onClick={copyLink}
							type="button"
						>
							<Glyph name={copied ? "check" : "copy"} />
							{copied ? "Copied" : "Copy link"}
						</button>
						<a className="pt-btn pt-btn--row" href={`/sfm?${link}`}>
							<Flag team="ylw" />
							Film it
						</a>
					</div>
				</div>

				<LoadoutPack
					catalog={catalog}
					className={clsName}
					key={`${cls} ${slot}`}
					onPick={wear}
					pick={slotPick(catalog.catalog, kit, slot)}
					pool={pool}
					slot={slot}
					slotName={slotName}
				/>
			</section>

			<section>
				<Rule note="Example data">From the lockers</Rule>
				<div className="pt-cards">
					{LOADOUTS.slice(0, 5).map((loadout) => (
						<LoadoutCard key={loadout.name} loadout={loadout} />
					))}
				</div>
			</section>
		</>
	);
}
