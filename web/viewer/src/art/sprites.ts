import type { Slot } from './palette'
import { mapRuns, type PixelMap, type Run } from './pixels'

/** Character layers share one 10×16 grid so they stack without offsets. */
const BODY = [
  '..........',
  '...oooo...',
  '..osssso..',
  '..osssso..',
  '..osesEo..',
  '..osssso..',
  '...osso...',
  '..oOOOOo..',
  '.oOOOOOOo.',
  '.osOOOOso.',
  '.osOOOOso.',
  '..oOOOOo..',
  '..ollllo..',
  '..olooLo..',
  '..oboobo..',
  '..oo..oo..',
]

const HAIR = {
  short: ['..........', '...hhhh...', '..hhhhhh..', '..hhsshh..', '..h....h..'],
  long: [
    '..........',
    '...hhhh...',
    '..hhhhhh..',
    '..hhsshh..',
    '.hh....hh.',
    '.hh....hh.',
    '.hh....hh.',
    '..h....h..',
  ],
  hat: ['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '..........'],
} as const

export interface CharacterLook {
  skin: 'skinLit' | 'skinDeep'
  hair: keyof typeof HAIR
  hairColour: Slot
  outfit: Slot
  legs: Slot
}

export function characterRuns(look: CharacterLook, x: number, y: number): Run[] {
  const body: PixelMap = {
    rows: BODY,
    legend: { o: 'ink', s: look.skin, e: 'ink', E: 'ink', O: look.outfit, l: look.legs, L: look.legs, b: 'shade' },
  }
  const hair: PixelMap = { rows: HAIR[look.hair], legend: { h: look.hairColour, s: look.skin } }
  return [...mapRuns(body, x, y), ...mapRuns(hair, x, y)]
}

export const CAST: readonly CharacterLook[] = [
  { skin: 'skinLit', hair: 'short', hairColour: 'hair', outfit: 'red', legs: 'shade' },
  { skin: 'skinDeep', hair: 'long', hairColour: 'ink', outfit: 'blue', legs: 'earthDark' },
  { skin: 'skinLit', hair: 'long', hairColour: 'gold', outfit: 'grassDark', legs: 'shade' },
  { skin: 'skinDeep', hair: 'hat', hairColour: 'redDark', outfit: 'cream', legs: 'blue' },
  { skin: 'skinLit', hair: 'hat', hairColour: 'wood', outfit: 'waterDark', legs: 'earthDark' },
  { skin: 'skinLit', hair: 'short', hairColour: 'redDark', outfit: 'blossom', legs: 'blue' },
]

export const LANTERN: PixelMap = {
  rows: ['..o..', '.ooo.', 'ogggo', 'ogggo', '.ooo.', '..o..', '..o..', '..o..', '..o..', '..o..', '.ooo.'],
  legend: { o: 'ink', g: 'glow' },
}

export const TREE: PixelMap = {
  rows: [
    '.....ppppp......',
    '...ppPPPPPpp....',
    '..pPPPPPPPPPpp..',
    '.pPPPPPPPPPPPPp.',
    'pPPPPPPPPPPPPPPp',
    'pPPPPPPPPPPPPPPp',
    '.pPPPPPPPPPPPPp.',
    '..ppPPPwwPPPpp..',
    '....pppwwpp.....',
    '.......ww.......',
    '.......ww.......',
    '......wwww......',
  ],
  legend: { p: 'redDark', P: 'blossom', w: 'earthDark' },
}

export const HOUSE: PixelMap = {
  rows: [
    '..............oooo..............',
    '...........ooorrrrooo...........',
    '........ooorrrrrrrrrrooo........',
    '.....ooorrrrrrrrrrrrrrrrooo.....',
    '..ooorrrrrrrrrrrrrrrrrrrrrrooo..',
    'oorrrrrrrrrrrrrrrrrrrrrrrrrrrroo',
    'oRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRo',
    '.ocwccccccccccwcccccccccccccwco.',
    '.ocwcoooocccccwccccccoooocccwco.',
    '.ocwcoggocccccwccccccoggocccwco.',
    '.ocwcoggocccccwccccccoggocccwco.',
    '.ocwcoooocccccwccccccoooocccwco.',
    '.ocwccccccooooooooccccccccccwco.',
    '.ocwccccccowwwwwwoccccccccccwco.',
    '.ocwccccccowwwwgwoccccccccccwco.',
    '.ocwccccccowwwwwwoccccccccccwco.',
    '.oooooooooooooooooooooooooooooo.',
  ],
  legend: { o: 'ink', r: 'red', R: 'redDark', c: 'cream', w: 'wood', g: 'glow' },
}
