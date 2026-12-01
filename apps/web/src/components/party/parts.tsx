// Parts every screen shares: the pennant, glyphs, the item tile, a person,
// and the tabs of a tool's screen.

import { DEFAULT_ASSET_BASE, iconUrl } from "@party.tf/stage";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

import { Pic } from "./pic";
import type { Team } from "./tools";

export type Quality =
	| "normal"
	| "unique"
	| "vintage"
	| "genuine"
	| "strange"
	| "unusual"
	| "haunted"
	| "collectors";

export interface Item {
	/** Backpack icon of the TF2 item catalog, without the extension. */
	icon: string;
	name: string;
	note?: string;
	quality: Quality;
}

const QUALITY_NAMES: Readonly<Record<Quality, string>> = {
	collectors: "Collector's",
	genuine: "Genuine",
	haunted: "Haunted",
	normal: "Normal",
	strange: "Strange",
	unique: "Unique",
	unusual: "Unusual",
	vintage: "Vintage",
};

/** The full name as TF2 writes it: quality first, except for Unique. */
export function itemTitle(item: Item): string {
	return item.quality === "unique"
		? item.name
		: `${QUALITY_NAMES[item.quality]} ${item.name}`;
}

/** The pennant: a tool's team colour, wherever a tool is named. */
export function Flag({ team }: { team: Team }) {
	return <i aria-hidden="true" className={`pt-flag pt-flag--${team}`} />;
}

type GlyphName =
	| "arrow"
	| "bookmark"
	| "check"
	| "copy"
	| "heart"
	| "close"
	| "comment"
	| "lock"
	| "pause"
	| "play"
	| "plus"
	| "swap";

const GLYPHS: Readonly<Record<GlyphName, ReactNode>> = {
	arrow: <path d="M3 9.5h11V4l7.5 8-7.5 8v-5.5H3z" />,
	bookmark: <path d="M6 2.5h12v19l-6-4.6-6 4.6z" />,
	check: <path d="M9.2 16.6 4.8 12.2l-2 2 6.4 6.4L21.2 8.6l-2-2z" />,
	close: (
		<path d="M5.6 3 12 9.4 18.4 3 21 5.6 14.6 12 21 18.4 18.4 21 12 14.6 5.6 21 3 18.4 9.4 12 3 5.6z" />
	),
	comment: <path d="M2.5 3h19v13H12l-5.5 5.500V16h-4z" />,
	copy: <path d="M8 2.5h12.5V17H17V6H8zM3.5 7H16v14.5H3.5z" />,
	heart: <path d="M12 21.5 3 12.4a5.6 5.6 0 0 1 9-6.3 5.6 5.6 0 0 1 9 6.3z" />,
	lock: (
		<path
			clipRule="evenodd"
			d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"
			fillRule="evenodd"
		/>
	),
	pause: <path d="M5 3h5v18H5zM14 3h5v18h-5z" />,
	play: <path d="M6 3l15 9-15 9z" />,
	plus: <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z" />,
	swap: (
		<path d="M7 3 1.5 8.5 7 14v-3.8h10V6.800H7zm10 7 5.5 5.500L17 21v-3.800H7v-3.400h10z" />
	),
};

/** A filled glyph in TF2's emblem style. Never a line icon. */
export function Glyph({ name }: { name: GlyphName }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 24 24">
			{GLYPHS[name]}
		</svg>
	);
}

export function SteamGlyph() {
	return (
		<svg aria-hidden="true" viewBox="0 0 24 24">
			<path d="M12 1.5a10.5 10.5 0 0 0-10.4 9.3l5.6 2.300a3 3 0 0 1 1.8-.5l2.6-3.700a4 4 0 1 1 4 4l-3.7 2.700a3 3 0 0 1-5.9.6L2 14.600A10.5 10.5 0 1 0 12 1.500zm3.6 4.800a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.200z" />
		</svg>
	);
}

/** The TF2 backpack square. The edge colour is the item's quality. */
export function ItemTile({
	item,
	onPick,
	size,
}: {
	item: Item;
	onPick?: (item: Item) => void;
	size?: number;
}) {
	const style = size ? ({ "--item": `${size}px` } as CSSProperties) : undefined;
	const title = itemTitle(item);
	const inner = (
		<>
			<Pic kind="item" src={iconUrl(DEFAULT_ASSET_BASE, item.icon)} />
			{item.note ? <em>{item.note}</em> : null}
		</>
	);
	if (onPick) {
		const pick = () => onPick(item);
		return (
			<button
				aria-label={title}
				className={`pt-item pt-q-${item.quality}`}
				onClick={pick}
				style={style}
				title={title}
				type="button"
			>
				{inner}
			</button>
		);
	}
	return (
		<span
			className={`pt-item pt-q-${item.quality}`}
			style={style}
			title={title}
		>
			{inner}
		</span>
	);
}

const WHO_COLOURS = [
	"var(--pt-blu)",
	"var(--pt-red)",
	"var(--pt-grn-dark)",
	"var(--pt-ylw-dark)",
];

/** A person. The square stands in for the Steam avatar. */
export function Who({ name }: { name: string }) {
	const colour = WHO_COLOURS[name.length % WHO_COLOURS.length];
	return (
		<span className="pt-who" style={{ "--who": colour } as CSSProperties}>
			<i>{name.slice(0, 1).toUpperCase()}</i>
			<span>{name}</span>
		</span>
	);
}

/** One choice among several: a button that knows whether it is the one
 * picked. Styles read `.is-on`, screen readers the pressed state. */
export function Pick({
	children,
	className,
	on,
	...rest
}: Omit<ComponentProps<"button">, "type"> & { on: boolean }) {
	const classes = [on ? "is-on" : "", className ?? ""].filter(Boolean);
	return (
		<button
			aria-pressed={on}
			className={classes.join(" ") || undefined}
			type="button"
			{...rest}
		>
			{children}
		</button>
	);
}

/** A row of choices by name, one of them picked. */
export function Picks<T extends string>({
	at,
	className,
	label,
	onPick,
	options,
}: {
	at: T;
	className?: string;
	/** What the row chooses, for screen readers. */
	label?: string;
	onPick: (id: T) => void;
	options: readonly { id: T; name: string }[];
}) {
	return (
		<fieldset
			aria-label={label}
			className={className ? `pt-picks ${className}` : "pt-picks"}
		>
			{options.map((option) => (
				<Pick
					key={option.id}
					on={option.id === at}
					onClick={() => onPick(option.id)}
				>
					{option.name}
				</Pick>
			))}
		</fieldset>
	);
}

/** The views of one tool's screen, and a note on the right if it needs one. */
export function Subtabs<T extends string>({
	at,
	note,
	onPick,
	tabs,
}: {
	at: T;
	note?: string;
	onPick: (tab: T) => void;
	tabs: readonly { id: T; name: string }[];
}) {
	return (
		<div className="pt-subtabs">
			<Picks at={at} onPick={onPick} options={tabs} />
			{note ? <small className="pt-cap">{note}</small> : null}
		</div>
	);
}
