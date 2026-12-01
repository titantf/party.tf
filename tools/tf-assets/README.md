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

## Trade goods

The trading catalog also needs keys, metal, crates and tools, which no class
equips. `trade_goods.py` reads them from the game's own item schema
(`scripts/items/items_game.txt`, names from `resource/tf_english.txt`) and
writes `trade-goods.json` next to the other output, plus `lists/icons-goods.txt`
for their icons. It is light (a few seconds, no Blender); rerun it after a TF2
item update, then run the pipeline with the new icon list:

```sh
python -I tools/tf-assets/trade_goods.py --out E:\party-tf\assets
python -I tools/tf-assets/pipeline.py --models tools/tf-assets/lists/models-all.txt --icons tools/tf-assets/lists/icons-all.txt --icons tools/tf-assets/lists/icons-goods.txt --out E:\party-tf\assets
python -I tools/tf-assets/test_trade_goods.py
```

`vpk.py` (VPK archives) and `vdf.py` (Valve's KeyValues text) are the shared
readers of both scripts. The tests run on the small schema in `fixtures/`.

## Lists

`lists/` holds every item model and icon path from `items_game.txt`, made by
Renown's `tools/tf-items.ts`. Smaller sets (starter, weapons, common) are there
for quick runs. `icons-goods.txt` is written by `trade_goods.py`.

## Rule

These files come from Valve's game. Never sell them or anything made from them.
