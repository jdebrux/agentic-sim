# Art style guide

Draft for sign-off. The live reference is Storybook under **Art / Style sheet**.

## Grid and scale

| Item | Size in art pixels |
|---|---|
| Ground tile | 32×16 (2:1 isometric) |
| Elevation step | 8 |
| Character | 10×16 |
| View | 480×270, upscaled by whole device pixels |

Edges step two pixels across for one down. No anti-aliasing and no alpha blending.

## Palette

`web/viewer/src/art/palette.ts` is the source of truth. Art names a slot, never a
colour, and each slot has a day and a night value. `ink` and `shade` are the
deep shadows shared by every area. At most 32 colours per mood.

## Light

- Light comes from the upper left: left faces are lighter than right faces.
- Night swaps the palette. Nothing is tinted or overlaid.
- `glow` turns warm at night for windows and lanterns. Light pools are dithered
  in palette colours.

## Layer order, back to front

Sky and clouds, island cliff edge, water, ground, paths, rear decoration,
characters and props sorted by depth, overhangs, light glow, labels and UI.

## Characters

Layers share one grid: body, then hair. Skin, hair style, hair colour, outfit
and legs vary independently. Every sprite has an `ink` outline.

## How art is made

Assets are made by hand or in code. Image generators are for inspiration only.

- **Buildings and props** are shape models (`web/viewer/src/art/solid.ts`): a
  function from voxel to material, projected into exact isometric pixels with an
  ink outline. One voxel is 2×2 px; a ground tile is 8×8 voxels. See `inn.ts`.
- **Characters and organic details** are text pixel maps (`sprites.ts`).
