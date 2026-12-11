<p align="center">
  <img src=".github/banner.png" alt="party.tf" width="100%">
</p>

<p align="center"><b>Four TF2 community tools in one site: loadouts, scenes, HUDs and trading, drawn in TF2's own style.</b></p>

> [!NOTE]
> party.tf is archived. Its tools now live on [titan.tf](https://hype.titan.tf).

## The tools

| | |
| :-- | :-- |
| <img src=".github/screenshots/loadouts.webp" alt="Loadouts"> | <img src=".github/screenshots/easy-sfm.webp" alt="Easy SFM"> |
| **Loadouts.** Dress any class in real items on a lit 3D stage, pick an unusual effect and the lighting, then save it, share a link or browse other people's loadouts. A loadout.tf alternative. | **Easy SFM.** Source Filmmaker without the learning curve. Pick a set, a cast and a moment (taunts, poses, gestures, partner taunts), choose a look, then render a poster, GIF or clip. |
| <img src=".github/screenshots/hud-builder.webp" alt="HUD builder"> | <img src=".github/screenshots/outpost.webp" alt="The Outpost"> |
| **HUD builder.** Build your own TF2 HUD on a live in-game preview: move and restyle every element on every screen, use your own font, then download a HUD folder that drops into `tf/custom`. | **The Outpost.** A trading board in the spirit of tf2outpost.com: Has and Wants rows, search by side and quality, bookmarks, comments and a price check. Items for items, never cash. |

Now on titan.tf: [Loadouts](https://hype.titan.tf/loadout) · [Easy SFM](https://hype.titan.tf/sfm) · [HUD builder](https://hype.titan.tf/hud) · [The Outpost](https://hype.titan.tf/market?tab=tf2)

## Stack

| Part | Built with |
| :-- | :-- |
| Site (`apps/web`) | Next.js 16, React 19, Tailwind CSS 4 |
| API (`apps/server`) | Hono on Bun, Better Auth with Steam sign-in |
| Database (`packages/db`) | MongoDB with Mongoose |
| 3D stage (`packages/stage`) | three.js, glTF models and animations |
| HUD compiler (`packages/hud`) | TypeScript, writes TF2 `.res` files |
| Asset pipeline (`tools/tf-assets`) | Python and Blender, reads TF2's VPKs directly |
| Repo | Bun workspaces, Turborepo, Biome (Ultracite), Zod |

## Run it locally

Needs [Bun](https://bun.sh) 1.4+, Node.js 22, MongoDB and a TF2 install for the game assets.

```bash
bun install
```

1. **Settings.** Create `apps/server/.env` and `apps/web/.env`. The `.env.schema` file next to each lists every key. Point `DATABASE_URL` at your MongoDB. `POLAR_ACCESS_TOKEN` and `OPENROUTER_API_KEY` can be any value if you skip payments and AI.
2. **TF2 assets.** The models, icons and maps are Valve's, so they stay out of git. Build them from your own TF2 install with the [asset pipeline](tools/tf-assets/README.md), then link them into the site:
   ```bash
   bun run assets:link <asset folder>
   ```
3. **Start.**
   ```bash
   bun run dev
   ```
   The site runs on [localhost:3001](http://localhost:3001) and the API on port 3000.

## Layout

```
apps/web               the site
apps/server            the API
packages/stage         3D stage: models, items, lighting, cameras
packages/hud           HUD model, layouts and the .res compiler
packages/tf-equipped   what a player has equipped, read from Steam
packages/api-client    shared API contracts
packages/db            database models
packages/auth          sign-in
packages/ui            shared components
tools/tf-assets        TF2 asset pipeline
tools/hud-base         extracts TF2's default HUD files
```

## License

[MIT](LICENSE). Team Fortress 2 and its assets belong to Valve. party.tf is a fan project, not affiliated with Valve.
