// The in-game panels TF2 draws in code rather than from labels and images:
// the kill feed, the crosshair glyphs, damage numbers, building status,
// objectives and notices. Each draws inside its panel's box, with the
// panel's settings (the kill feed's lines, colours and font) as the game
// reads them.

import { cn } from "@party.tf/ui/lib/utils";
import {
	at,
	Bar,
	Coin,
	FACES,
	FaceWords,
	HealthCross,
	Icon,
	Plate,
	Words,
} from "./hud-art-kit";
import { PanelText } from "./hud-art-text";
import type { ArtProps, ArtTable } from "./hud-draw-context";
import { inMoment, STATE_VALUES } from "./hud-moment";
import { faceFont, panelColour, panelFont, units } from "./hud-paint";
import { PLAYERS } from "./hud-samples";
import {
	settingBool,
	settingColour,
	settingFont,
	settingNumber,
	settingText,
} from "./hud-setting-values";

const KILLS = [
	{ killer: 0, team: "red", victim: 1, weapon: "gun" },
	{ killer: 2, team: "blu", victim: 3, weapon: "skull" },
	{ killer: 4, team: "red", victim: 5, weapon: "gun" },
	{ killer: 6, local: true, team: "blu", victim: 7, weapon: "star" },
	{ killer: 8, team: "red", victim: 9, weapon: "gun" },
	{ killer: 10, team: "blu", victim: 11, weapon: "skull" },
] as const;

const MAX_LINES = 12;

/** HudDeathNotice: one line per kill, with every setting the game reads. */
function KillFeed({ ctx, element }: ArtProps) {
	const lines = Math.min(MAX_LINES, settingNumber(element, "lines", 4));
	const lineHeight = settingNumber(element, "lineHeight", 16);
	const spacing = settingNumber(element, "lineSpacing", 4);
	const radius = settingNumber(element, "cornerRadius", 3);
	const iconScale = settingNumber(element, "iconScale", 0.35);
	const right = settingBool(element, "rightAligned", true);
	const font = settingFont(element, "font", ctx.layout, FACES.small);
	const colours = {
		blu: settingColour(element, "blue"),
		red: settingColour(element, "red"),
	};
	const rows = Array.from({ length: lines }, (_, index) => {
		const kill = KILLS[index % KILLS.length];
		return { ...kill, key: index };
	});
	return (
		<span
			className={cn("pt-hb-feed", right && "is-right")}
			style={{ gap: units(spacing) }}
		>
			{rows.map((row) => {
				const local = "local" in row;
				const other = row.team === "red" ? colours.blu : colours.red;
				return (
					<span
						className="pt-hb-feed__line"
						key={row.key}
						style={{
							background: settingColour(
								element,
								local ? "localBackground" : "background"
							),
							borderRadius: units(radius),
							height: units(lineHeight),
						}}
					>
						<Words colour={colours[row.team]} font={font}>
							{PLAYERS[row.killer % PLAYERS.length]}
						</Words>
						<span
							className="pt-hb-feed__icon"
							style={{
								color: settingColour(element, "icon"),
								height: units(lineHeight * (iconScale / 0.35) * 0.75),
							}}
						>
							<Icon name={row.weapon} />
						</span>
						<Words
							colour={local ? settingColour(element, "localText") : other}
							font={font}
						>
							{PLAYERS[row.victim % PLAYERS.length]}
						</Words>
					</span>
				);
			})}
		</span>
	);
}

/** The font TF2 draws the crosshair and hitmarker in when the layout picks none (the compiler's default). */
const GLYPH_FACE = { family: "TF2 Build", tall: 24, weight: 500 };

/** The crosshair or hitmarker: its characters in its font and colour, centred. */
function Glyph({ ctx, element, panel }: ArtProps) {
	const font = panelFont(panel, ctx.layout);
	return (
		<span className="pt-hb-centre pt-hb-fill">
			<FaceWords
				colour={panelColour(panel, ctx.layout, ctx.state)}
				ctx={ctx}
				face={GLYPH_FACE}
				style={
					font
						? { fontFamily: font.family, fontSize: units(font.size) }
						: undefined
				}
			>
				{settingText(element, "glyph", "+")}
			</FaceWords>
		</span>
	);
}

/** Damage you deal, floating over the enemy you hit, right of the crosshair. */
function DamageNumbers({ ctx, element, panel }: ArtProps) {
	const font = settingFont(element, "font", ctx.layout, FACES.number);
	const big = settingFont(element, "bigFont", ctx.layout, FACES.number);
	const centre = { x: panel.frame.wide / 2, y: panel.frame.tall / 2 };
	return (
		<>
			<Words
				className="pt-hb-float"
				colour={settingColour(element, "damage") ?? "#ff2b2b"}
				font={font}
				style={at(centre.x + 60, centre.y - 80)}
			>
				-62
			</Words>
			<Words
				className="pt-hb-float"
				colour={settingColour(element, "damage") ?? "#ff2b2b"}
				font={big}
				style={at(centre.x + 110, centre.y - 50)}
			>
				-117
			</Words>
		</>
	);
}

/** One team's King of the Hill clock. */
function TeamClock({ ctx, team }: ArtProps & { team: "blu" | "red" }) {
	return (
		<Plate className="pt-hb-centre pt-hb-fill" tone={team}>
			<FaceWords ctx={ctx} face={FACES.smallNumber}>
				{team === "blu" ? "1:52" : "2:40"}
			</FaceWords>
		</Plate>
	);
}

/** A player plate: avatar, name and health, as target IDs draw it. */
function TargetPlate({ ctx }: ArtProps) {
	return (
		<Plate className="pt-hb-fill pt-hb-row">
			<HealthCross ctx={ctx} value={150} />
			<FaceWords ctx={ctx} face={FACES.name}>
				{PLAYERS[4]}
			</FaceWords>
		</Plate>
	);
}

/** Units the game leaves between a target ID's avatar and the name. */
const AVATAR_GAP = 3;

/** A target ID's name, moved right past the avatar as the game moves it. */
function TargetName(props: ArtProps) {
	const { ctx, element, panel } = props;
	const avatar = element.parts.find((part) => part.def.id === "avatar");
	const drawn =
		avatar?.shown &&
		inMoment(ctx.screen, avatar.target, avatar.defaults?.visible, ctx.state);
	const indent = drawn
		? avatar.frame.left + avatar.frame.wide + AVATAR_GAP - panel.frame.left
		: 0;
	return <PanelText {...props} indent={Math.max(0, indent)} />;
}

const BUILDINGS = [
	{ fill: 0.9, icon: "gun", level: 3, name: "Sentry" },
	{ fill: 0.7, icon: "wrench", level: 2, name: "Dispenser" },
	{ fill: 1, icon: "star", level: 1, name: "Entrance" },
	{ fill: 0.4, icon: "star", level: 1, name: "Exit" },
] as const;

/** The Engineer's building list, down the top left of the screen. */
function Buildings({ ctx }: ArtProps) {
	return (
		<span className="pt-hb-stack" style={at(6, 60, 110)}>
			{BUILDINGS.map((building) => (
				<Plate className="pt-hb-building" key={building.name}>
					<Icon name={building.icon} />
					<FaceWords ctx={ctx} face={FACES.label}>
						{building.name} {building.level}
					</FaceWords>
					<Bar fill={building.fill} />
				</Plate>
			))}
		</span>
	);
}

/** A meter on its own: the bow and the boss bars. */
function Meter({ element }: ArtProps) {
	return <Bar fill={element.def.id === "bowCharge" ? 0.7 : 0.55} />;
}

const TEAM_CLASSES = [
	"scout",
	"soldier",
	"pyro",
	"demoman",
	"medic",
	"sniper",
] as const;

/** Every teammate and enemy along the top, either side of the timer. */
function TeamStatus({ panel }: ArtProps) {
	const middle = panel.frame.wide / 2;
	const tile = 16;
	return (
		<>
			{(["blu", "red"] as const).map((team) => (
				<span
					className={`pt-hb-team pt-hb-team--${team}`}
					key={team}
					style={at(
						team === "blu" ? middle - 64 - tile * 6 : middle + 64,
						4,
						tile * 6,
						tile
					)}
				>
					{TEAM_CLASSES.map((cls) => (
						<Coin cls={cls} key={cls} />
					))}
				</span>
			))}
		</>
	);
}

/** Rounds won in a tournament match, as pips. */
function RoundCounter({ ctx }: ArtProps) {
	return (
		<Plate className="pt-hb-centre pt-hb-fill pt-hb-row">
			<FaceWords colour="var(--hb-blu)" ctx={ctx} face={FACES.smallNumber}>
				2
			</FaceWords>
			<FaceWords ctx={ctx} face={FACES.label}>
				Round 4
			</FaceWords>
			<FaceWords colour="var(--hb-red)" ctx={ctx} face={FACES.smallNumber}>
				1
			</FaceWords>
		</Plate>
	);
}

/** Five control points of an attack and defend map, by their owner team. */
const POINTS = [
	{ id: "a", owner: "blu" },
	{ id: "b", owner: "blu" },
	{ id: "c", owner: "neutral" },
	{ id: "d", owner: "red" },
	{ id: "e", owner: "red" },
] as const;
const KOTH_POINT = [{ id: "koth", owner: "neutral" }] as const;

/** The control point icons, centred at the top of their strip. */
function ControlPoints({ ctx, panel }: ArtProps) {
	const shown = ctx.state.objective === "koth" ? KOTH_POINT : POINTS;
	const size = 24;
	const wide = shown.length * (size + 4);
	return (
		<span
			className="pt-hb-points"
			style={at(panel.frame.wide / 2 - wide / 2, 0, wide, size)}
		>
			{shown.map((point) => (
				<i
					className={`pt-hb-point pt-hb-point--${point.owner}`}
					key={point.id}
				/>
			))}
		</span>
	);
}

/** Standing on a point: its icon filling up, and how many cap it. */
function Capture({ ctx }: ArtProps) {
	return (
		<span className="pt-hb-centre pt-hb-fill pt-hb-row">
			<i className="is-capping pt-hb-point pt-hb-point--neutral" />
			<FaceWords ctx={ctx} face={FACES.number}>
				x2
			</FaceWords>
		</span>
	);
}

/** A boss's health over the top of the screen. */
function BossHealth({ ctx }: ArtProps) {
	return (
		<span className="pt-hb-centre pt-hb-fill pt-hb-stack">
			<FaceWords ctx={ctx} face={FACES.name}>
				Monoculus
			</FaceWords>
			<Bar colour="#8ee07a" fill={0.55} />
		</span>
	);
}

/** Players talking on voice chat, down the right. */
function Voice({ ctx, element }: ArtProps) {
	const wide = settingNumber(element, "itemWide", 100);
	return (
		<span className="pt-hb-stack" style={at(0, 70, wide)}>
			{[1, 6].map((index) => (
				<Plate className="pt-hb-row" key={index}>
					<Icon name="speaker" />
					<FaceWords ctx={ctx} face={FACES.label}>
						{PLAYERS[index]}
					</FaceWords>
				</Plate>
			))}
		</span>
	);
}

const NOTICES: Readonly<Record<string, string>> = {
	alert: "Your team captured the point",
	hint: "Press E to call for a Medic",
	streak: "batters_up is on a killing spree!",
};

/** A notice across the screen: alerts, hints and killstreaks. */
function Notice({ ctx, element }: ArtProps) {
	const big = element.def.id === "streak";
	return (
		<span className="pt-hb-centre pt-hb-fill">
			<Plate className="pt-hb-pad" style={big ? at(0, 330) : undefined}>
				<FaceWords ctx={ctx} face={big ? FACES.name : FACES.label}>
					{NOTICES[element.def.id] ?? element.def.name}
				</FaceWords>
			</Plate>
		</span>
	);
}

const WEAPONS = ["Rocket Launcher", "Shotgun", "Shovel"];

/** The weapon slots that open down the right when you switch weapons. */
function WeaponSelection({ ctx, panel }: ArtProps) {
	return (
		<span className="pt-hb-stack" style={at(panel.frame.wide - 130, 140, 120)}>
			{WEAPONS.map((name, index) => (
				<Plate
					className="pt-hb-slot"
					key={name}
					tone={index === 0 ? "tan" : "dark"}
				>
					<FaceWords ctx={ctx} face={FACES.smallNumber}>
						{index + 1}
					</FaceWords>
					<FaceWords ctx={ctx} face={FACES.label}>
						{name}
					</FaceWords>
				</Plate>
			))}
		</span>
	);
}

/** A panel of item slots: the quick switch and the inspect panel. */
function ItemSlots({ ctx }: ArtProps) {
	return (
		<Plate className="pt-hb-fill pt-hb-pad pt-hb-stack">
			{WEAPONS.map((name) => (
				<Plate className="pt-hb-slot" key={name} tone="deep">
					<Icon name="gun" />
					<FaceWords ctx={ctx} face={FACES.label}>
						{name}
					</FaceWords>
				</Plate>
			))}
		</Plate>
	);
}

/** A flag icon in its team's colour. */
function Flag({ panel }: ArtProps) {
	const team = panel.def.id === "blueFlag" ? "blu" : "red";
	return (
		<span className="pt-hb-centre pt-hb-fill">
			<i className={`pt-hb-flag pt-hb-flag--${team}`} />
		</span>
	);
}

/** The chat line you type into. */
function ChatInput({ ctx }: ArtProps) {
	return (
		<Plate className="pt-hb-fill pt-hb-row" tone="deep">
			<FaceWords ctx={ctx} face={FACES.small}>
				Say :
			</FaceWords>
		</Plate>
	);
}

/** The class you play, standing in for the 3D model. */
function ClassModel({ ctx }: ArtProps) {
	return (
		<span className="pt-hb-centre pt-hb-fill pt-hb-model">
			<Coin cls={ctx.state.cls} />
		</span>
	);
}

const CHAT = [
	{ name: PLAYERS[5], said: "uber ready, push left", team: "blu" },
	{ name: PLAYERS[0], said: "gg", team: "red" },
	{ name: PLAYERS[3], said: "sentry up on the bridge", team: "blu" },
] as const;

/** The last lines of chat, names in their team colour, in the chat font. */
function ChatLines({ ctx, panel }: ArtProps) {
	const font =
		panelFont(panel, ctx.layout) ?? faceFont(FACES.small, ctx.layout);
	const colour = panelColour(panel, ctx.layout, ctx.state);
	return (
		<span className="pt-hb-chat pt-hb-fill">
			{CHAT.map((line) => (
				<Words colour={colour} font={font} key={line.name}>
					<b className={`pt-hb-chat__${line.team}`}>{line.name}</b> :{" "}
					{line.said}
				</Words>
			))}
		</span>
	);
}

/** A disguised Spy's weapon. */
function WeaponModel() {
	return (
		<span className="pt-hb-centre pt-hb-fill pt-hb-ink">
			<Icon name="gun" />
		</span>
	);
}

export const GAME_ART: ArtTable = {
	"game:alert": Notice,
	"game:bossHealth": BossHealth,
	"game:bowCharge": Meter,
	"game:buildings": Buildings,
	"game:capture": Capture,
	"game:chat.history": ChatLines,
	"game:chat.input": ChatInput,
	"game:controlPoints": ControlPoints,
	"game:crosshair": Glyph,
	"game:damage": DamageNumbers,
	"game:disguise.model": WeaponModel,
	"game:flags.blueFlag": Flag,
	"game:flags.carried": Flag,
	"game:flags.redFlag": Flag,
	"game:healTarget": TargetPlate,
	"game:hint": Notice,
	"game:hitmarker": Glyph,
	"game:inspect": ItemSlots,
	"game:killfeed": KillFeed,
	"game:kothTimer.blue": (props) => <TeamClock {...props} team="blu" />,
	"game:kothTimer.red": (props) => <TeamClock {...props} team="red" />,
	"game:playerClass.model": ClassModel,
	"game:quickSwitch": ItemSlots,
	"game:roundCounter": RoundCounter,
	"game:spectatorTargetId": TargetPlate,
	"game:streak": Notice,
	"game:targetId.health": ({ ctx }) => (
		<span className="pt-hb-centre pt-hb-fill">
			<HealthCross ctx={ctx} value={STATE_VALUES.health.normal} />
		</span>
	),
	"game:targetId.name": TargetName,
	"game:teamStatus": TeamStatus,
	"game:voice": Voice,
	"game:weaponSelection": WeaponSelection,
};
