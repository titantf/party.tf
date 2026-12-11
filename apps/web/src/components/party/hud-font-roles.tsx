// The fonts of the whole HUD, by role (numbers, text, small print): a built
// in font or your own TTF or OTF. An upload is read with the engine's own
// font reader, so a bad file gets the error the compiler would give; a good
// one is drawn on the board and sent with the download.

import {
	FONT_ROLES,
	type FontRole,
	type FontSource,
	type HudLayout,
} from "@party.tf/hud";
import { useId, useState } from "react";

import { Group } from "./hud-fields";
import { type FontFiles, newUploadId, readFontFile } from "./hud-fonts";
import { removeFont, setRoleFont, withBuiltin } from "./hud-layout";
import {
	fontName,
	fontStack,
	PICKABLE_FONTS,
	ROLE_DEFAULTS,
	ROLE_NAMES,
} from "./hud-look";
import type { Edit } from "./hud-state";
import { Glyph, Pick, Picks } from "./parts";

const ROLES = (Object.keys(FONT_ROLES) as FontRole[]).map((id) => ({
	id,
	name: ROLE_NAMES[id],
}));

const SAMPLE: Readonly<Record<FontRole, string>> = {
	numbers: "125",
	small: "Aa",
	text: "Abc",
};

function FontPick({
	on,
	onPick,
	onRemove,
	role,
	source,
}: {
	on: boolean;
	onPick: () => void;
	onRemove?: () => void;
	role: FontRole;
	source: FontSource;
}) {
	return (
		<span className="pt-hb-fontpick">
			<Pick on={on} onClick={onPick} style={{ fontFamily: fontStack(source) }}>
				<b>{SAMPLE[role]}</b>
				{fontName(source)}
			</Pick>
			{onRemove ? (
				<button
					aria-label={`Remove ${fontName(source)}`}
					className="pt-hb-fontpick__drop"
					onClick={onRemove}
					type="button"
				>
					<Glyph name="close" />
				</button>
			) : null}
		</span>
	);
}

export function FontRoles({
	edit,
	files,
	layout,
}: {
	edit: (change: Edit) => void;
	files: FontFiles;
	layout: HudLayout;
}) {
	const inputId = useId();
	const [role, setRole] = useState<FontRole>("numbers");
	const [problem, setProblem] = useState<string | undefined>();
	const current = layout.theme.fonts[role];
	const currentSource = layout.fonts.find((font) => font.id === current);
	const uploads = layout.fonts.filter((font) => font.kind === "upload");
	const missing = new Set(files.missing(layout).map((font) => font.id));

	async function upload(file: File | undefined) {
		if (!file) {
			return;
		}
		const read = await readFontFile(file);
		if ("error" in read) {
			setProblem(read.error);
			return;
		}
		setProblem(undefined);
		const id = newUploadId(layout);
		await files.add(id, read);
		edit((now) =>
			setRoleFont(now, role, { file: file.name, id, kind: "upload" })
		);
	}

	return (
		<Group title="Fonts">
			<Picks at={role} label="Font role" onPick={setRole} options={ROLES} />
			<div className="pt-hud__fonts">
				{PICKABLE_FONTS.map((font) => {
					const source: FontSource = {
						builtin: font.id,
						id: font.id,
						kind: "builtin",
					};
					const on = currentSource
						? currentSource.kind === "builtin" &&
							currentSource.builtin === font.id
						: ROLE_DEFAULTS[role] === font.id;
					return (
						<FontPick
							key={font.id}
							on={on}
							onPick={() =>
								edit((now) => {
									if (ROLE_DEFAULTS[role] === font.id) {
										return setRoleFont(now, role, undefined);
									}
									const added = withBuiltin(now, font.id);
									const picked = added.layout.fonts.find(
										(entry) => entry.id === added.id
									);
									return setRoleFont(added.layout, role, picked ?? source);
								})
							}
							role={role}
							source={source}
						/>
					);
				})}
				{uploads.map((source) => (
					<FontPick
						key={source.id}
						on={current === source.id}
						onPick={() => edit((now) => setRoleFont(now, role, source))}
						onRemove={() => {
							edit((now) => removeFont(now, source.id));
							files.remove(source.id);
						}}
						role={role}
						source={source}
					/>
				))}
				<label className="pt-hud__upload" htmlFor={inputId}>
					<Glyph name="plus" />
					Your own .ttf or .otf
					<input
						accept=".ttf,.otf,font/ttf,font/otf"
						className="pt-hb-file"
						id={inputId}
						onChange={(event) => {
							upload(event.target.files?.[0]);
							event.target.value = "";
						}}
						type="file"
					/>
				</label>
			</div>
			{problem ? (
				<p className="pt-hb-problem" role="alert">
					{problem}
				</p>
			) : null}
			{uploads
				.filter((source) => missing.has(source.id))
				.map((source) => (
					<p className="pt-hb-problem" key={source.id} role="alert">
						Upload {fontName(source)} again or remove it: this browser no longer
						has the file
					</p>
				))}
		</Group>
	);
}
