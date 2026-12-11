// The comments under a trade, as on TF2 Outpost's trade page: who said
// what and when, with the poster's own answers marked. Posting, deleting
// and reporting need a signed-in player, so signed out the thread is read
// only and ends in the sign-in button.

import type { TradeComment } from "./example-data";
import { SteamGlyph, Who } from "./parts";

/** "No comments", "1 comment", "3 comments". */
export function commentCount(count: number): string {
	if (count === 0) {
		return "No comments";
	}
	return count === 1 ? "1 comment" : `${count} comments`;
}

export function TradeThread({
	comments,
	id,
}: {
	comments: readonly TradeComment[];
	/** The id the count button points at. */
	id: string;
}) {
	return (
		<div className="pt-thread" id={id}>
			{comments.length > 0 ? (
				<ol>
					{comments.map((comment) => (
						<li key={comment.id}>
							<div className="pt-thread__who">
								<Who name={comment.by} />
								{comment.byOwner ? (
									<span className="pt-tag pt-tag--tool">Poster</span>
								) : null}
								<small>{comment.when}</small>
							</div>
							<p>{comment.body}</p>
						</li>
					))}
				</ol>
			) : null}
			<button
				className="pt-btn pt-btn--blu pt-btn--row pt-btn--sm"
				type="button"
			>
				<SteamGlyph />
				Sign in to comment
			</button>
		</div>
	);
}
