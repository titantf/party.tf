// Home's scene: the whole rec room, with each station as a way in.

import type { CSSProperties, ReactNode } from "react";

import { Flag } from "./parts";
import { Room } from "./room";
import { TOOLS } from "./tools";

export function SceneHome({ children }: { children: ReactNode }) {
	return (
		<div className="pt-scene pt-scene--home">
			<div className="pt-scene__pan">
				<div className="pt-scene__inner">
					<Room />
					{TOOLS.map((tool) => (
						<a
							className={`pt-spot pt-spot--${tool.id}`}
							data-tool={tool.id}
							href={tool.href}
							key={tool.id}
							style={{ "--x": tool.at } as CSSProperties}
						>
							<span className="pt-spot__sign">
								<b>
									<Flag team={tool.team} />
									{tool.name}
								</b>
								<small>{tool.station}</small>
							</span>
						</a>
					))}
				</div>
			</div>
			{children}
		</div>
	);
}
