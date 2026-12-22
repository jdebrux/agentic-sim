import type { PixelMap } from './pixels'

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
