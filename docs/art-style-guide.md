# Art style guide

Draft for sign-off. The live reference is Storybook under **Art / Style sheet**,
**Art / Creatures**, **Art / Market square** and **World / Generated World**.

## Grid and scale

| Item | Size in art pixels |
|---|---|
| Ground tile | 32×16 (2:1 isometric) |
| Elevation step | 8 |
| Creature box | 24×26 (body about 18×14) |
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

## World layout

One floating island, generated from a seed (`web/viewer/src/world/generate.ts`).
The market, plaza and park are hand-built and stamped onto it. Noise for height
and moisture fills the rest with meadow, forest, blossom grove, hills and water.
Roads join the landmarks, bridging any water. The same seed MUST give the same
world. Terrain is cleaned up so that nothing is one tile wide: no puddles, loose
pillars or tiny hills, and high ground climbs one level at a time.
Terrain between landmarks is scenery: the simulation knows only the three
locations.

## Layer order, back to front

Sky and clouds, island cliff edge, water, ground, paths, rear decoration,
characters and props sorted by depth, overhangs, light glow, labels and UI.

## Creatures

Agents are small glossy creatures: ink outline, shine upper left, two eyes with
a catchlight, two feet. `web/viewer/src/art/creature.ts` decides the look and
`drawCreature.ts` draws it.

| Provider | Colour | Shape | Topper | Idle |
|---|---|---|---|---|
| Anthropic | terracotta | round | spark | slow blink |
| OpenAI | mint teal | round | curl | bounce |
| Google | blue | drop | four-colour sparkle | glance |
| Meta | indigo | wide | twin loops | sway |
| Mistral | amber | tall | flame | lean |
| DeepSeek | navy | wide | spout and tail | dive |

These are nods to each brand, not copies of logos.

- An unknown provider gets a creature generated from a hash of its name. Without
  a model name, the agent ID is hashed. Generated creatures never use a brand's
  colour or topper.
- Agents from one provider differ by an accessory picked from the agent ID:
  none, blush, bow or freckles.
- The model name is self-reported and only changes appearance.
- Creature colours are outside the world palette and don't change at night.
- Every creature also idles by squashing and blinking. Reduced motion holds it
  still.

## How art is made

Assets are made by hand or in code. Image generators are for inspiration only.

- **Buildings and props** are shape models (`web/viewer/src/art/solid.ts`): a
  function from voxel to material, projected into exact isometric pixels with an
  ink outline. One voxel is 2×2 px; a ground tile is 8×8 voxels. See `inn.ts`.
- **Creatures and organic details** are text pixel maps (`drawCreature.ts`,
  `sprites.ts`). Labels use the 3×5 font in `font.ts`.
