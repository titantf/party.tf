"use client";

// HUD builder: pick a screen, drag every element where you want it, set your
// font and colours, then download a folder for tf/custom.

import { useState } from "react";

import { HUDS } from "./example-data";
import { HudCanvas, type HudLook } from "./hud-canvas";
import {
	ELEMENTS,
	FONTS,
	HEALTH_STATES,
	type HealthState,
	type HudElement,
	RATIOS,
	resPosition,
	SCREENS,
	type ScreenId,
	SWATCHES,
	TOGGLES,
} from "./hud-data";
import { Glyph, Pick, Picks, Subtabs, Who } from "./parts";
import { Pic } from "./pic";

type Layout = Record<ScreenId, HudElement[]>;

function startLayout(): Layout {
	return {
		classes: [...ELEMENTS.classes],
		game: [...ELEMENTS.game],
		menu: [...ELEMENTS.menu],
		scores: [...ELEMENTS.scores],
	};
}

const GALLERY_SETS = ["upward", "coaltown", "decoy"];

const TABS = [
	{ id: "builder", name: "Builder" },
	{ id: "huds", name: "HUDs" },
] as const;

export function HudView() {
	const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("builder");
	const [screenId, setScreenId] = useState<ScreenId>("game");
	const [layout, setLayout] = useState<Layout>(startLayout);
	const [selected, setSelected] = useState("health");
	const [ratioId, setRatioId] = useState("16x9");
	const [fontId, setFontId] = useState("build");
	const [ink, setInk] = useState(SWATCHES[0].hex);
	const [health, setHealth] = useState<HealthState>("normal");
	const [grid, setGrid] = useState(true);
	const [toggles, setToggles] = useState<Record<string, boolean>>(() =>
		Object.fromEntries(TOGGLES.map((entry) => [entry.id, entry.on]))
	);

	const screen = SCREENS.find((entry) => entry.id === screenId) ?? SCREENS[0];
	const ratio = RATIOS.find((entry) => entry.id === ratioId) ?? RATIOS[0];
	const elements = layout[screenId];
	const current =
		elements.find((entry) => entry.id === selected) ?? elements[0];
	const res = resPosition(current.x, current.y, ratio.value);
	const font = FONTS.find((entry) => entry.id === fontId) ?? FONTS[0];
	const healthState =
		HEALTH_STATES.find((entry) => entry.id === health) ?? HEALTH_STATES[0];

	const look: HudLook = {
		font: font.family,
		health,
		healthValue: healthState.value,
		ink,
		toggles,
	};

	function pickScreen(id: ScreenId) {
		setScreenId(id);
		setSelected(layout[id][0].id);
	}

	function move(id: string, x: number, y: number) {
		setLayout({
			...layout,
			[screenId]: elements.map((entry) =>
				entry.id === id ? { ...entry, x, y } : entry
			),
		});
	}

	function nudge(dx: number, dy: number) {
		move(current.id, current.x + dx, current.y + dy);
	}

	if (tab === "huds") {
		return (
			<div className="pt-view">
				<Subtabs at={tab} note="Example data" onPick={setTab} tabs={TABS} />
				<div className="pt-huds pt-scroll">
					{HUDS.map((hud, index) => (
						<article className="pt-hud-card pt-paper" key={hud.name}>
							<div className="pt-hud-card__shot">
								<Pic
									alt=""
									kind="map"
									src={`/assets/maps/${GALLERY_SETS[index % 3]}.webp`}
								/>
								<span className="pt-hud-card__hp">
									{[175, 300, 125][index % 3]}
								</span>
								<span className="pt-hud-card__ammo">
									{[6, 40, 4][index % 3]}
								</span>
							</div>
							<h3>{hud.name}</h3>
							<p>
								<span className="pt-tag pt-tag--tool">{hud.tags}</span>
								<span>{hud.ratios}</span>
							</p>
							<div className="pt-card__foot">
								<Who name={hud.by} />
								<button className="pt-btn pt-btn--sm" type="button">
									Remix
								</button>
							</div>
						</article>
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="pt-view">
			<Subtabs at={tab} onPick={setTab} tabs={TABS} />
			<section className="pt-hud">
				<div className="pt-hud__table">
					<div className="pt-hud-bar">
						<Picks
							at={screenId}
							label="Screen"
							onPick={pickScreen}
							options={SCREENS}
						/>
						<Picks
							at={ratioId}
							className="pt-hud-bar__ratios"
							label="Aspect ratio"
							onPick={setRatioId}
							options={RATIOS}
						/>
					</div>

					<div className="pt-fit">
						<div className="pt-hud__frame">
							<HudCanvas
								elements={elements}
								grid={grid}
								look={look}
								onMove={move}
								onSelect={setSelected}
								ratio={ratio.value}
								selected={current.id}
								set={screen.set}
							/>
						</div>
					</div>
					<div className="pt-hud__layers">
						<Picks
							at={current.id}
							label="Element"
							onPick={setSelected}
							options={elements}
						/>
						<label className="pt-switch">
							<input
								checked={grid}
								onChange={() => setGrid(!grid)}
								type="checkbox"
							/>
							<i />
							Grid
						</label>
					</div>
				</div>

				<aside className="pt-panel pt-side pt-side--pinned">
					<div className="pt-hud__inspect pt-scroll pt-side__body">
						<div className="pt-hud__now">
							<b>{current.name}</b>
							<span className="pt-cap">{current.file}</span>
						</div>

						<div className="pt-hud__pos">
							<dl>
								<div>
									<dt>xpos</dt>
									<dd>{res.xpos}</dd>
								</div>
								<div>
									<dt>ypos</dt>
									<dd>{res.ypos}</dd>
								</div>
							</dl>
							<fieldset aria-label="Nudge" className="pt-hud__nudge">
								<button
									aria-label="Up"
									onClick={() => nudge(0, -0.5)}
									type="button"
								>
									<Glyph name="arrow" />
								</button>
								<button
									aria-label="Left"
									onClick={() => nudge(-0.5, 0)}
									type="button"
								>
									<Glyph name="arrow" />
								</button>
								<button
									aria-label="Right"
									onClick={() => nudge(0.5, 0)}
									type="button"
								>
									<Glyph name="arrow" />
								</button>
								<button
									aria-label="Down"
									onClick={() => nudge(0, 0.5)}
									type="button"
								>
									<Glyph name="arrow" />
								</button>
							</fieldset>
						</div>

						<div className="pt-field">
							<div className="pt-hud__fonts">
								{FONTS.map((entry) => (
									<Pick
										key={entry.id}
										on={entry.id === fontId}
										onClick={() => setFontId(entry.id)}
										style={{ fontFamily: entry.family }}
									>
										<b>185</b>
										{entry.name}
									</Pick>
								))}
								<button className="pt-hud__upload" type="button">
									<Glyph name="plus" />
									Your own .ttf
								</button>
							</div>
						</div>

						<div className="pt-field">
							<span>Colour</span>
							<div className="pt-hud__inks">
								{SWATCHES.map((entry) => (
									<Pick
										aria-label={entry.name}
										key={entry.hex}
										on={entry.hex === ink}
										onClick={() => setInk(entry.hex)}
										style={{ background: entry.hex }}
										title={entry.name}
									/>
								))}
							</div>
						</div>

						<div className="pt-field">
							<span>Health</span>
							<Picks
								at={health}
								className="pt-hud__health"
								onPick={setHealth}
								options={HEALTH_STATES}
							/>
						</div>

						<div className="pt-hud__toggles">
							{TOGGLES.map((entry) => (
								<label className="pt-switch" key={entry.id}>
									<input
										checked={toggles[entry.id]}
										onChange={() =>
											setToggles({ ...toggles, [entry.id]: !toggles[entry.id] })
										}
										type="checkbox"
									/>
									<i />
									{entry.name}
								</label>
							))}
						</div>
					</div>
					<button className="pt-btn pt-btn--tool pt-hud__export" type="button">
						Download HUD
					</button>
				</aside>
			</section>
		</div>
	);
}
