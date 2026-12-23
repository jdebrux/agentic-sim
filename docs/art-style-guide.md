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
- The viewer shows day or night, or follows the device's colour scheme.
- Night swaps the palette. Nothing is tinted or overlaid.
- `glow` turns warm at night for windows and lanterns. Light pools are dithered
  in palette colours.

## World layout

One floating island, generated from a seed (`web/viewer/src/world/generate.ts`).
The generator gives each tile a height and a ground type, and nothing else.
`terrain.ts` draws them.

- A highland at the back steps down to the front, one level (16 px) at a time.
- The market and plaza sit on low ground. The park is one level up.
- Roads are flat. They climb only on stairs, and only towards the back right, so
  every flight faces the viewer.
- A river leaves the highland, falls forward and spills off the western side.
- Borders wander off the tile grid. Landmarks, roads and stairs stay square.
- The island has one rounded outline.
- Terrain keeps the flat style: solid colour, sparse dots, plain earth sides.
- Below a thin crust of earth hang tiers of isometric blocks of warm rock,
  deepest in the middle, with a few small rocks adrift. Every edge is vertical or
  2:1.
  Waterfalls hang clear of the rock and break into strands.

Each area has one landmark and reads at a glance:

| Area | Landmark | Around it |
|---|---|---|
| Market | Inn | Shop, stalls, fountain, harbour |
| Plaza | Clock tower | Café, parasol tables, statue, notice board, flower cart, hedges |
| Park | Pagoda on the pond | Tea house, torii, arched bridge, lanterns, rock garden |

Walks through a landmark MUST stay clear of props. Trees keep two tiles back.

The same seed MUST give the same world. Terrain between landmarks is scenery:
the simulation knows only the three locations.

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
  `sprites.ts`).
- **Text** is [Tiny5](https://github.com/Gissio/font_tiny5) at 8 px (OFL),
  cut to 1-bit by `font.ts`. Characters it lacks show as `?`.
