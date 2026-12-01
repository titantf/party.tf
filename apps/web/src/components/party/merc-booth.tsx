"use client";

// A merc on the shared 3D stage (@party.tf/stage): the real TF2 class model
// wearing real TF2 items. The class emblem holds the spot until the model
// is in, and stays if the device cannot draw 3D.

import type { LightId, MercSpec } from "@party.tf/stage";

import { MercStageView } from "@/components/stage/merc-stage-view";

import { ClassCoin } from "./classes";

export function MercBooth({
	label,
	light,
	spec,
}: {
	/** What the merc is, for screen readers. */
	label: string;
	light: LightId;
	spec: MercSpec;
}) {
	return (
		<div className="pt-merc">
			<ClassCoin className="pt-merc__wait" cls={spec.cls} eager />
			<MercStageView label={label} light={light} spec={spec} />
		</div>
	);
}
