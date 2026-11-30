# TF2 assets

Turns the TF2 item models and backpack icons from a local TF2 install into web
files (GLB models, WebP icons) for the three.js stage. It reads the game's VPK
archives directly, like GCFScape, so nothing has to be extracted by hand.

## Needs

- A TF2 client install (default `E:\SteamLibrary\steamapps\common\Team Fortress 2\tf`)
- Blender 4.5 with the SourceIO add-on (`--blender`, `--blender-scripts`)
- gltf-transform for the shrink step (`--gltf`), on Node from nvm (the version in `.nvmrc`; `--node` overrides it)

## Run

```sh
python -I tools/tf-assets/pipeline.py --models tools/tf-assets/lists/models-all.txt --icons tools/tf-assets/lists/icons-all.txt --out E:\party-tf\assets
```

A stopped run picks up where it left off. Output goes outside the repo, since
the files are Valve's and add up to hundreds of MB. `manifest.json` in the
output lists what failed.

## Lists

`lists/` holds every item model and icon path from `items_game.txt`, made by
Renown's `tools/tf-items.ts`. Smaller sets (starter, weapons, common) are there
for quick runs.

## Rule

These files come from Valve's game. Never sell them or anything made from them.
