# party.tf

TF2 community tools in one site, split out from Renown.

1. **Loadouts**: build, save and share class loadouts with a proper renderer and lighting.
2. **Easy SFM**: make TF2 scenes with built-in animations, taunts and poses. No hand animation.
3. **HUD builder**: build your own TF2 HUD. Own font, every element movable, every screen editable.
4. **Trading board**: classic Outpost-style trade listings.

## Layout

| Path | What |
| --- | --- |
| `apps/web` | Next.js site (port 3001) |
| `apps/server` | Hono API on Bun (port 3000) |
| `apps/native` | Expo app |
| `apps/extension` | Browser extension (WXT) |
| `apps/fumadocs` | Docs site |
| `apps/tui` | Terminal UI (OpenTUI) |
| `packages/auth` | Better Auth setup |
| `packages/db` | Mongoose models |
| `packages/tf-equipped` | What a player has equipped in TF2: the shared contract, the Steam backpack reader, the client reader |
| `packages/ui` | Shared UI components |
| `packages/config` | Shared TypeScript config |

## Develop

Needs Bun 1.4+, Node.js 22.22+ and a MongoDB instance.

```bash
bun install
bun run dev          # everything
bun run dev:web      # site only
bun run dev:server   # API only
```

Environment files are `apps/server/.env`, `apps/web/.env` and `apps/native/.env`. Their keys are described in the `.env.schema` file next to each.

## Checks

```bash
bun run check        # lint and format check (Ultracite on Biome)
bun run fix          # auto-fix
bun run check-types  # TypeScript
```

The pre-commit hook formats staged files and rejects source files over 500 lines.

## Rules

- Stay close to TF2's own art style. One coherent product.
- Never sell items made from Valve's TF2 assets for real money. Nothing sold may affect gameplay.
- Use bun. Git worktrees live in `D:\wt\<name>`.
