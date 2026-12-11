// A font choice for one panel or one font setting: the font (TF2's own, a
// built in one or an upload of this layout) and its size in TF2's units.
// Changing only the size keeps the face TF2 uses there.

import type { BuiltinFontId, FontStyle, HudLayout } from "@party.tf/hud";
import type { SchemeFontDefaults } from "@party.tf/hud/server";
import { useId } from "react";

import { NumberField } from "./hud-fields";
import { withBuiltin } from "./hud-layout";
import {
	familyRole,
	fontName,
	PICKABLE_FONTS,
	ROLE_DEFAULTS,
} from "./hud-look";
import { builtinOfFamily } from "./hud-scheme";
import type { Edit } from "./hud-state";

const BUILTIN = "b:";
const SOURCE = "s:";
const MIN_SIZE = 4;
const MAX_SIZE = 200;
/** The size a font starts at when TF2 names no face. */
const FACE_SIZE = 14;

/** The select's key of a layout font: built in fonts by their engine id. */
function keyOf(layout: HudLayout, id: string): string {
	const source = layout.fonts.find((font) => font.id === id);
	return source?.kind === "builtin"
		? `${BUILTIN}${source.builtin}`
		: `${SOURCE}${id}`;
}

/** The layout font id a select key names, adding a built in font if needed. */
function resolve(
	layout: HudLayout,
	key: string
): { id: string; layout: HudLayout } {
	if (key.startsWith(BUILTIN)) {
		return withBuiltin(layout, key.slice(BUILTIN.length) as BuiltinFontId);
	}
	return { id: key.slice(SOURCE.length), layout };
}

/** The font TF2 draws a face in, as a layout font: the theme's role font or its built in twin. */
function faceSource(
	layout: HudLayout,
	face: SchemeFontDefaults | undefined
): { id: string; layout: HudLayout } {
	const role = face ? familyRole(face.family) : undefined;
	const roleId = role ? layout.theme.fonts[role] : undefined;
	if (roleId) {
		return { id: roleId, layout };
	}
	const builtin =
		(face && builtinOfFamily(face.family)) ?? ROLE_DEFAULTS[role ?? "text"];
	return withBuiltin(layout, builtin);
}

export function FontField({
	edit,
	face,
	label,
	layout,
	value,
	write,
}: {
	edit: (change: Edit) => void;
	/** The scheme font TF2 uses here. */
	face: SchemeFontDefaults | undefined;
	label: string;
	layout: HudLayout;
	value: FontStyle | undefined;
	/** Puts a font style (or TF2's own back) into a layout. */
	write: (layout: HudLayout, font: FontStyle | undefined) => HudLayout;
}) {
	const id = useId();
	const uploads = layout.fonts.filter((font) => font.kind === "upload");
	const size = value?.size ?? face?.tall;

	function pickFont(key: string) {
		edit((current) => {
			if (key === "") {
				return write(current, undefined);
			}
			const picked = resolve(current, key);
			return write(picked.layout, {
				...value,
				font: picked.id,
				size: size ?? FACE_SIZE,
			});
		});
	}

	function pickSize(next: number | undefined) {
		edit((current) => {
			if (next === undefined) {
				return value
					? write(current, { ...value, size: face?.tall ?? FACE_SIZE })
					: current;
			}
			const source = value
				? { id: value.font, layout: current }
				: faceSource(current, face);
			return write(source.layout, { ...value, font: source.id, size: next });
		});
	}

	return (
		<div className="pt-hb-font">
			<label className="is-wide pt-hb-field" htmlFor={id}>
				<span>{label}</span>
				<select
					className="pt-input"
					id={id}
					onChange={(event) => pickFont(event.target.value)}
					value={value ? keyOf(layout, value.font) : ""}
				>
					<option value="">TF2's own{face ? ` (${face.family})` : ""}</option>
					{PICKABLE_FONTS.map((font) => (
						<option key={font.id} value={`${BUILTIN}${font.id}`}>
							{font.name}
						</option>
					))}
					{uploads.map((font) => (
						<option key={font.id} value={`${SOURCE}${font.id}`}>
							{fontName(font)}
						</option>
					))}
				</select>
			</label>
			<NumberField
				label="Size"
				max={MAX_SIZE}
				min={MIN_SIZE}
				onChange={pickSize}
				value={size}
			/>
		</div>
	);
}
