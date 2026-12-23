/**
 * One palette, two moods. Art refers to colours by slot name, never by value,
 * so night is a straight swap with no tinting or blending.
 */
const DAY = {
  ink: 0x1f1a2e, // outlines, deepest shadow (shared by every area)
  shade: 0x3a3050, // shared soft shadow
  sky: 0x8fc7e8,
  cloud: 0xf4efe2,
  grassLit: 0x9bc665,
  grass: 0x6fa352,
  grassDark: 0x4b7a45,
  stoneLit: 0xd9cdb8,
  stone: 0xb3a48f,
  stoneDark: 0x80725f,
  rock: 0x7f7c8e, // the island's bare underside
  rockDark: 0x57546c,
  // Warm rock that cools as it falls into shadow.
  cragLit: 0xa08474,
  crag: 0x80655c,
  cragDark: 0x61494b,
  cragDeep: 0x45343f,
  earthLit: 0xb5825a,
  earth: 0x8c5e43,
  earthDark: 0x62402f,
  woodLit: 0xc98f54,
  wood: 0x9a6638,
  waterLit: 0x9ad9e0,
  water: 0x4f9fc4,
  waterDark: 0x33709c,
  blossom: 0xf2a9b8,
  blossomDark: 0xc97592,
  red: 0xc8503f,
  redDark: 0x8f332f,
  gold: 0xf2c14e,
  cream: 0xf6e7c8,
  blue: 0x4a6fa5,
  glow: 0x33709c, // windows and lanterns: dark glass by day
}

export type Slot = keyof typeof DAY
export type Palette = Readonly<Record<Slot, number>>

export const PALETTES: Readonly<Record<'day' | 'night', Palette>> = {
  day: DAY,
  night: {
    ink: 0x0d0b18,
    shade: 0x1c1832,
    sky: 0x1d2147,
    cloud: 0x4a4a78,
    grassLit: 0x3f6b66,
    grass: 0x2f5257,
    grassDark: 0x243d49,
    stoneLit: 0x7a7793,
    stone: 0x5b5878,
    stoneDark: 0x423f5e,
    rock: 0x403d5a,
    rockDark: 0x2b2942,
    cragLit: 0x57475a,
    crag: 0x44374c,
    cragDark: 0x332a3f,
    cragDeep: 0x251f32,
    earthLit: 0x5e4658,
    earth: 0x473446,
    earthDark: 0x312436,
    woodLit: 0x6e4c52,
    wood: 0x52373f,
    waterLit: 0x4a7ba6,
    water: 0x2b4a7a,
    waterDark: 0x1f3460,
    blossom: 0x9a6a92,
    blossomDark: 0x6c4672,
    red: 0x853a4a,
    redDark: 0x5b2739,
    gold: 0xd99a45,
    cream: 0xb7a9a8,
    blue: 0x35497a,
    glow: 0xffd56a, // the warm window light that carries the night village
  },
}
