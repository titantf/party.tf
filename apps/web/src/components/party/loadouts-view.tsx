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
	type TfClass,
	UNUSUAL_EFFECT_IDS,
	type UnusualEffectId,
} from "@party.tf/stage";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ClassPicker, classTitle } from "./classes";
import { LOADOUTS } from "./example-data";
import { LoadoutCard } from "./loadout-card";
import {
	isWeaponSlot,
	type Kit,
	mercSpec,
	poolFor,
	SLOTS,
	type SlotId,
	slotPick,
	starterKit,
	tileItem,
	type WeaponSlot,
} from "./loadout-kit";
import {
	type LoadoutLink,
	MAX_LOADOUT_NAME,
	readLoadout,
	rememberLoadout,
	writeLoadout,
} from "./loadout-link";
import { LoadoutPack } from "./loadout-pack";
import { MercBooth } from "./merc-booth";
import { Flag, Glyph, ItemTile, Pick, Picks, Subtabs } from "./parts";
import { useCatalog } from "./use-catalog";

const COPIED_MS = 2000;

const LIGHT_OPTIONS = LIGHT_IDS.map((id) => ({ id, name: LIGHTS[id].name }));

const TABS = [
	{ id: "build", name: "Build" },
	{ id: "browse", name: "Browse" },
] as const;

/** "burning-flames" as "Burning Flames". */
function effectName(id: UnusualEffectId): string {
	return id
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

export function LoadoutsView() {
	const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("build");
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
	const spec = useMemo(
		() => mercSpec(catalog.catalog, cls, kit, held, effect),
		[catalog.catalog, cls, effect, held, kit]
	);

	/** Puts a loadout on the merc: one from a link, or one from Browse. */
	function open(loadout: LoadoutLink) {
		setCls(loadout.cls);
		setEdited(loadout.kit);
		setHeld(loadout.held);
		setSlot(loadout.held);
		setLight(loadout.light);
		setEffect(loadout.effect);
		setName(loadout.name);
	}

	// A link that names a loadout opens it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the screen opens
	useEffect(() => {
		const link = readLoadout(window.location.search);
		if (link) {
			open(link);
		}
		setLinked(true);
	}, []);

	// From then on the address follows every change, and the lobby's merc
	// with it.
	const link = writeLoadout({ cls, effect, held, kit: edited, light, name });
	useEffect(() => {
		if (linked) {
			window.history.replaceState(null, "", `?${link}`);
			rememberLoadout(link);
		}
	}, [link, linked]);

	useEffect(() => {
		if (!copied) {
			return;
		}
		const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
		return () => window.clearTimeout(timer);
	}, [copied]);

	const clsName = classTitle(cls);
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

	if (tab === "browse") {
		return (
			<div className="pt-view">
				<Subtabs at={tab} note="Example data" onPick={setTab} tabs={TABS} />
				<div className="pt-cards pt-scroll">
					{LOADOUTS.map((loadout) => (
						<LoadoutCard
							key={loadout.name}
							loadout={loadout}
							onOpen={(picked) => {
								open(picked);
								setTab("build");
							}}
						/>
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="pt-view">
			<Subtabs at={tab} onPick={setTab} tabs={TABS} />
			<section className="pt-lo">
				<div className="pt-panel pt-side pt-side--pinned">
					<div className="pt-scroll pt-side__body">
						<input
							aria-label="Loadout name"
							className="pt-input"
							maxLength={MAX_LOADOUT_NAME}
							onChange={(event) => setName(event.target.value)}
							placeholder={`Name this ${clsName}`}
							value={name}
						/>
						<ul className="pt-lo__slots">
							{SLOTS.map((entry) => {
								const pick = slotPick(catalog.catalog, kit, entry.id);
								const item = pick
									? catalog.catalog?.items[String(pick.defindex)]
									: undefined;
								return (
									<li key={entry.id}>
										<Pick
											className="pt-lo__slot"
											on={entry.id === slot}
											onClick={() => openSlot(entry.id)}
										>
											{item ? (
												<ItemTile item={tileItem(item, pick)} size={46} />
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
										</Pick>
									</li>
								);
							})}
						</ul>
						<select
							aria-label="Unusual effect"
							className="pt-input"
							onChange={(event) =>
								setEffect(
									UNUSUAL_EFFECT_IDS.find((id) => id === event.target.value) ??
										""
								)
							}
							value={effect}
						>
							<option value="">No unusual effect</option>
							{UNUSUAL_EFFECT_IDS.map((id) => (
								<option key={id} value={id}>
									{effectName(id)}
								</option>
							))}
						</select>
					</div>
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
						<Link className="pt-btn pt-btn--row" href={`/sfm?${link}` as Route}>
							<Flag team="ylw" />
							Film it
						</Link>
					</div>
				</div>

				<div className="pt-lo__mid">
					<ClassPicker
						at={cls}
						className="pt-lo__classes pt-picks"
						onPick={pickClass}
					/>
					<div className="pt-lo__stage">
						<MercBooth
							label={`${clsName} in this loadout`}
							light={light}
							spec={spec}
						/>
					</div>
					<Picks
						at={light}
						className="pt-lo__lights"
						label="Light"
						onPick={setLight}
						options={LIGHT_OPTIONS}
					/>
				</div>

				<LoadoutPack
					catalog={catalog}
					key={`${cls} ${slot}`}
					onPick={wear}
					pick={slotPick(catalog.catalog, kit, slot)}
					pool={pool}
					slot={slot}
					slotName={slotName}
				/>
			</section>
		</div>
	);
}
