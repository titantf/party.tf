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

## Animations

```sh
python -I tools/tf-assets/anims.py --out E:\party-tf\assets [--classes soldier,heavy]
```

Pulls each class model and the animation models it includes
(`<class>_animations.mdl`, `<class>_workshop_animations.mdl` for the paid and
community taunts) out of the VPKs, picks the clips `lists/anims.txt` names
(stand, run, crouch, jump per weapon slot, the voice command gestures, every
stock taunt, the common paid and community taunts, one side of each partner
taunt), and has Blender (`convert_anims.py`) put them on the class skeleton
the stage uses. Gestures, which TF2 lays over a stand pose, are baked onto
that pose. Writes `anims/<class>.glb` (the clips) and `anims/<class>.json`
(name, title, category, length, loop per clip); `anims/manifest.json` lists
what failed and what a class does not have. A class already written for the
same picks is skipped.

Shared by both tools: `vpk.py` (reading the VPKs), `mdl.py` (an MDL's
materials, included models and sequences), `toolkit.py` (options, Blender,
gltf-transform) and, inside Blender, `blender_sourceio.py`.

## Lists

`lists/` holds every item model and icon path from `items_game.txt`, made by
Renown's `tools/tf-items.ts`. Smaller sets (starter, weapons, common) are there
for quick runs.

## Rule

These files come from Valve's game. Never sell them or anything made from them.
