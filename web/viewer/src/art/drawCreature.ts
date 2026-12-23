import type { Eyes, Look, Ramp, Shape, Topper } from './creature'
import { type Run, toRuns } from './pixels'

/** Every creature fits this box, standing on its bottom edge, centred. */
export const CREATURE_BOX = { width: 24, height: 26 } as const
export const IDLE_FRAMES = 8

/** Half-widths of the body, top row first. */
const SHAPES: Record<Shape, readonly number[]> = {
  round: [3, 5, 6, 7, 8, 8, 9, 9, 9, 9, 9, 8, 7],
  tall: [3, 5, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 7, 6],
  wide: [4, 6, 8, 9, 9, 10, 10, 10, 10, 9, 8],
  drop: [1, 2, 3, 4, 5, 6, 7, 8, 8, 9, 9, 9, 8, 7],
  square: [6, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 7, 6],
}

/** Drawn centred on the head, overlapping its top row, and outlined automatically. a accent, b base, s shine. */
const TOPPERS: Record<Exclude<Topper, 'none'>, readonly string[]> = {
  spark: ['....a....', '.a..a..a.', '..a.a.a..', '...aaa...', 'aaaasaaaa', '...aaa...', '..a.a.a..'],
  curl: ['.aaaa..', 'aa..aa.', 'a....a.', '....aa.', '...aa..', '...a...'],
  sparkle: ['...b...', '...b...', '..bbb..', 'aaashhh', '..sss..', '...s...', '...s...'],
  loops: ['.aaa...aaa.', 'a...a.a...a', 'a...a.a...a', '.aaa...aaa.', '...a...a...', '....a.a....'],
  flame: ['......a..', '....a.a..', '...aa.a..', '..aabaa..', '.aabbaa..', '.abbbaa..'],
  spout: ['.aa...aa.', 'a..a.a..a', '....a....', '....a....', '....a....'],
  horns: ['a..........a', 'aa........aa', 'aaa......aaa', '.aaa....aaa.'],
  leaf: ['.....aaa.', '...aaaaaa', '..aaaaaaa', '..aaaaa..', '...aaa...', '...a.....'],
  ears: ['.a........a.', 'bbb......bbb', 'babb....bbab', 'bbbb....bbbb'],
  antenna: ['.aa.', 'aaaa', 'aaaa', '.aa.', '.a..', '.a..'],
  crown: ['a...a...a', 'aa.aaa.aa', 'aaaaaaaaa', 'aaaaaaaaa'],
}

/** The whale tail, up the left flank. */
const TAIL = ['aa.aa', 'aaaaa', '.bbb.', '..bb.', '..bbb']

const BOW = 0xe23b4e
const BLUSH = 0xff8fa8
const SHINE_TOPPER = 0xffffff
const EYE_WHITE = 0xfdfcff
/** Google's sparkle keeps four colours. */
const FOUR = { a: 0xfbbc04, b: 0xea4335, s: 0x34a853, h: 0x8ab4ff }

function motion(look: Look, frame: number) {
  const step = frame % IDLE_FRAMES
  const wave = [0, 0, 1, 1, 0, 0, -1, -1][step] ?? 0
  return {
    squash: step === 4 || step === 5,
    blink: step === 6,
    hop: look.idle === 'bounce' && (step === 1 || step === 2) ? 2 : 0,
    sink: look.idle === 'dive' && (step === 2 || step === 3) ? 2 : 0,
    shift: look.idle === 'sway' ? wave : 0,
    lean: look.idle === 'lean' ? wave : 0,
    glance: look.idle === 'glance' ? wave : 0,
  }
}

type Put = (x: number, y: number, paint: number) => void

/** A passing expression, in place of the creature's own eyes. */
export type Face = 'happy' | 'asleep' | 'dizzy'

export function creatureRuns(look: Look, atX: number, atY: number, frame = 0, face?: Face): Run[] {
  const { ramp } = look
  const m = motion(look, frame)
  let rows = SHAPES[look.shape]
  // Squash: lose a row near the top, gain a pixel of width below.
  if (m.squash) rows = [rows[0] ?? 3, ...rows.slice(2)].map((hw, i) => (i > 3 ? hw + 1 : hw))

  const cx = CREATURE_BOX.width / 2 + m.shift
  const floor = CREATURE_BOX.height - 4 - m.hop + m.sink
  const top = floor - rows.length

  const body = new Set<string>()
  const add = (x: number, y: number) => body.add(`${x},${y}`)
  rows.forEach((hw, i) => {
    // Lean shears the upper half.
    const lean = i < rows.length / 2 ? m.lean : 0
    for (let x = cx - hw + lean; x < cx + hw + lean; x++) add(x, top + i)
  })
  for (const foot of [cx - 5, cx + 2]) for (let x = foot; x < foot + 3; x++) add(x, floor)

  const pixels = new Map<string, { x: number; y: number; paint: number }>()
  const put: Put = (x, y, paint) => pixels.set(`${x},${y}`, { x, y, paint })
  for (const key of body) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    // Light from the upper left: whatever is near the lower-right edge is in shade.
    put(x, y, body.has(`${x + 3},${y + 2}`) ? ramp.base : ramp.shade)
  }
  for (const key of body) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ] as const) {
      if (!body.has(`${nx},${ny}`)) put(nx, ny, ramp.outline)
    }
  }

  const shineX = cx - (rows[3] ?? 6) + 2
  for (const [dx, dy] of [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [0, 2],
  ] as const) {
    put(shineX + dx, top + 3 + dy, ramp.shine)
  }

  const eyeY = floor - 8
  if (face) expression(put, ramp, face, cx - 2, eyeY)
  else eyes(put, ramp, look.eyes, cx - 2 + m.glance, eyeY, m.blink)
  accessory(put, ramp, look.accessory, cx, eyeY, top)
  if (look.topper !== 'none') {
    const stuck = new Map<string, { x: number; y: number; paint: number }>()
    const stick: Put = (x, y, paint) => stuck.set(`${x},${y}`, { x, y, paint })
    topper(stick, ramp, look.topper, cx + m.lean, top)
    if (look.topper === 'spout') stamp(stick, TAIL, cx - 11, floor - 9, { a: ramp.base, b: ramp.base })
    // Outline only into empty space, so the join with the head stays clean.
    for (const { x, y } of stuck.values()) {
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        const key = `${nx},${ny}`
        if (!stuck.has(key) && !pixels.has(key)) put(nx, ny, ramp.outline)
      }
    }
    for (const [key, pixel] of stuck) pixels.set(key, pixel)
  }

  return toRuns([...pixels.values()], atX, atY)
}

/** Facing down-right, so the face sits right of centre. */
function eyes(put: Put, ramp: Ramp, kind: Eyes, x: number, y: number, blink: boolean) {
  const height = kind === 'tall' ? 4 : kind === 'round' ? 3 : 2
  const offset = kind === 'sleepy' ? 2 : kind === 'round' ? 1 : 0
  for (const ex of [x, x + 5]) {
    for (let dx = 0; dx < 2; dx++) {
      if (blink) put(ex + dx, y + 2, ramp.outline)
      else for (let dy = 0; dy < height; dy++) put(ex + dx, y + offset + dy, ramp.outline)
    }
    if (!blink) put(ex, y + offset, EYE_WHITE)
  }
}

const FACES: Record<Face, readonly string[]> = {
  happy: ['.o.', 'o.o'],
  asleep: ['o.o', '.o.'],
  dizzy: ['o.o', '.o.', 'o.o'],
}

function expression(put: Put, ramp: Ramp, face: Face, x: number, y: number) {
  for (const ex of [x - 1, x + 4]) stamp(put, FACES[face], ex, y + 1, { o: ramp.outline })
}

function accessory(put: Put, ramp: Ramp, kind: Look['accessory'], cx: number, eyeY: number, top: number) {
  if (kind === 'blush') {
    for (const x of [cx - 6, cx - 5, cx - 4, cx + 6, cx + 7]) for (const y of [4, 5]) put(x, eyeY + y, BLUSH)
  }
  if (kind === 'freckles') {
    for (const [x, y] of [
      [cx - 6, 4],
      [cx - 4, 5],
      [cx - 3, 3],
      [cx + 7, 4],
      [cx + 6, 6],
    ] as const) {
      put(x, eyeY + y, ramp.outline)
    }
  }
  if (kind === 'bow') {
    stamp(put, ['oo...oo', 'obo.obo', 'obbobbo', 'obo.obo', 'oo...oo'], cx + 2, top - 1, { o: ramp.outline, b: BOW })
  }
}

function stamp(put: Put, rows: readonly string[], x: number, y: number, paints: Record<string, number>) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const paint = paints[row.charAt(dx)]
      if (paint !== undefined) put(x + dx, y + dy, paint)
    }
  })
}

function topper(put: Put, ramp: Ramp, kind: Exclude<Topper, 'none'>, cx: number, top: number) {
  const rows = TOPPERS[kind]
  const paints: Record<string, number> = { a: ramp.accent, b: ramp.base, s: SHINE_TOPPER }
  if (kind === 'sparkle') Object.assign(paints, FOUR)
  stamp(put, rows, cx - Math.floor((rows[0]?.length ?? 0) / 2), top - rows.length + 2, paints)
}
