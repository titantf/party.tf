import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		background_color: "#191412",
		description:
			"TF2 community tools: Loadouts, Easy SFM, a HUD builder and The Outpost.",
		display: "standalone",
		icons: [
			{
				sizes: "192x192",
				src: "/favicon/web-app-manifest-192x192.png",
				type: "image/png",
			},
			{
				sizes: "512x512",
				src: "/favicon/web-app-manifest-512x512.png",
				type: "image/png",
			},
		],
		name: "party.tf",
		short_name: "party.tf",
		start_url: "/",
		theme_color: "#191412",
	};
}
