"use client";

// Where the scene stands: no map (its background), or a TF2 map at one of
// its spots, as the maps index lists them.

import type { MapInfo, SceneMap } from "@party.tf/stage";
import { type ChangeEvent, useCallback } from "react";

const NO_MAP = "";
/** A map and spot as one option value: "<map id>/<spot id>". */
const SEPARATOR = "/";

function optionValue(map: SceneMap | null): string {
	return map ? `${map.id}${SEPARATOR}${map.spot}` : NO_MAP;
}

export function MapPicker({
	maps,
	onPick,
	picked,
}: {
	maps: readonly MapInfo[];
	onPick: (map: SceneMap | null) => void;
	picked: SceneMap | null;
}) {
	const pick = useCallback(
		(event: ChangeEvent<HTMLSelectElement>) => {
			const [id, spot] = event.target.value.split(SEPARATOR);
			onPick(id && spot ? { id, spot } : null);
		},
		[onPick]
	);
	return (
		<label className="grid gap-1">
			<span className="text-muted-foreground">
				Map{maps.length === 0 ? " (no maps converted yet)" : ""}
			</span>
			<select
				className="rounded border bg-background px-2 py-1"
				id="map"
				onChange={pick}
				value={optionValue(picked)}
			>
				<option value={NO_MAP}>No map</option>
				{maps.map((map) => (
					<optgroup key={map.id} label={map.name}>
						{map.spots.map((spot) => (
							<option
								key={spot.id}
								value={optionValue({ id: map.id, spot: spot.id })}
							>
								{map.name}: {spot.name}
							</option>
						))}
					</optgroup>
				))}
			</select>
		</label>
	);
}
