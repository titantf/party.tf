import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";

const withVarlock = varlockNextConfigPlugin();

import type { NextConfig } from "next";

import { withPwa } from "./pwa.config";

const nextConfig: NextConfig = {
	reactCompiler: true,
	transpilePackages: ["@party.tf/stage", "@party.tf/tf-equipped", "shiki"],
	typedRoutes: true,
};

export default withVarlock(withPwa(nextConfig));
