import { type Paint, type Run, toRuns } from './pixels'

/** A 3×5 capital font for labels and nameplates: one octal digit per row, one bit per pixel. */
const GLYPHS: Record<string, string> = {
  A: '25755',
  B: '65656',
  C: '34443',
  D: '65556',
  E: '74647',
  F: '74644',
  G: '34553',
  H: '55755',
  I: '72227',
  J: '11152',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '65555',
  O: '25552',
  P: '65644',
  Q: '25563',
  R: '65655',
  S: '34216',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  '0': '25552',
  '1': '26227',
  '2': '61247',
  '3': '61216',
  '4': '55711',
  '5': '74616',
  '6': '34652',
  '7': '71222',
  '8': '25252',
  '9': '25316',
  '-': '00700',
  '.': '00002',
  '/': '11244',
  '?': '61202',
}

export const textWidth = (text: string) => Math.max(0, text.length * 4 - 1)

export function textRuns(text: string, x: number, y: number, paint: Paint): Run[] {
  const pixels: { x: number; y: number; paint: Paint }[] = []
  for (const [i, char] of [...text.toUpperCase()].entries()) {
    if (char === ' ') continue
    for (const [dy, row] of [...(GLYPHS[char] ?? GLYPHS['?'] ?? '')].entries()) {
      for (let dx = 0; dx < 3; dx++) {
        if (Number(row) & (4 >> dx)) pixels.push({ x: i * 4 + dx, y: dy, paint })
      }
    }
  }
  return toRuns(pixels, x, y)
}
