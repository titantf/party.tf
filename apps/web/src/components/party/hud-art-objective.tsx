// The panels that show the match itself: the teams along the top, King of
// the Hill clocks, control points and capping, flags, tournament rounds and
// a boss's health. Each draws inside its panel's box.

import { at, Bar, Coin, FACES, FaceWords, Plate } from "./hud-art-kit";
import type { ArtProps, ArtTable } from "./hud-draw-context";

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

/** A flag icon in its team's colour. */
function Flag({ panel }: ArtProps) {
	const team = panel.def.id === "blueFlag" ? "blu" : "red";
	return (
		<span className="pt-hb-centre pt-hb-fill">
			<i className={`pt-hb-flag pt-hb-flag--${team}`} />
		</span>
	);
}

export const OBJECTIVE_ART: ArtTable = {
	"game:bossHealth": BossHealth,
	"game:capture": Capture,
	"game:controlPoints": ControlPoints,
	"game:flags.blueFlag": Flag,
	"game:flags.carried": Flag,
	"game:flags.redFlag": Flag,
	"game:kothTimer.blue": (props) => <TeamClock {...props} team="blu" />,
	"game:kothTimer.red": (props) => <TeamClock {...props} team="red" />,
	"game:roundCounter": RoundCounter,
	"game:teamStatus": TeamStatus,
};
