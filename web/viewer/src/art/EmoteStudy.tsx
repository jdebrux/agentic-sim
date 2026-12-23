/** A mockup of creatures acting out what they do, without badges. Not used by the app. */
import { useCallback } from 'react'
import { lookFor } from './creature'
import { CREATURE_BOX, creatureRuns, type Face } from './drawCreature'
import { textRuns, textWidth, useFont } from './font'
import { AnimatedLayer } from './layers'
import { blockRuns, ELEVATION, MATERIALS, type Paint, type Run, TILE_W, toRuns } from './pixels'
import { useStep } from './useStep'

export const EMOTE_STUDY_SIZE = { width: 240, height: 112 } as const

/** Frames in one loop of every act. */
const LOOP = 36
/** The frame shown to people who don't want motion. */
const STILL = 12
/** Top of the creatures' boxes. */
const TOP = 48

/** A small drawing with a dark rim, so that it reads against anything. */
function sticker(rows: readonly string[], x: number, y: number, paints: Record<string, Paint>): Run[] {
  const filled = new Map<string, { x: number; y: number; paint: Paint }>()
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const paint = paints[row.charAt(dx)]
      if (paint !== undefined) filled.set(`${dx},${dy}`, { x: dx, y: dy, paint })
    }
  })
  const rim = new Map<string, { x: number; y: number; paint: Paint }>()
  for (const { x: px, y: py } of filled.values()) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${px + dx},${py + dy}`
        if (!filled.has(key)) rim.set(key, { x: px + dx, y: py + dy, paint: 'ink' })
      }
    }
  }
  return toRuns([...rim.values(), ...filled.values()], x, y)
}

const Z_SMALL = ['zzzz', '..z.', '.z..', 'zzzz']
const Z_BIG = ['zzzzz', '...z.', '..z..', '.z...', 'zzzzz']
/** A coin seen turning: face on, angled, edge on. */
const COIN = [
  ['.ggg.', 'gcggg', 'gcggg', 'ggggg', '.ggg.'],
  ['.g.', 'cgg', 'cgg', 'ggg', '.g.'],
  ['g', 'g', 'g', 'g', 'g'],
  ['.g.', 'ggc', 'ggc', 'ggg', '.g.'],
]
const DROP = ['..w..', '..w..', '.www.', 'wcwww', 'wwwww', '.www.']
const MARK = ['rr', 'rr', 'rr', 'rr', '..', 'rr']
const SPARK = ['.c.', 'ccc', '.c.']
const PUFF = [
  ['.cc.', 'cccc', '.cc.'],
  ['.cc..c.', 'cccc...', '.cc..cc', '.....cc'],
  ['c....c.', '.......', '..c....', '.....c.'],
]

function stand(model: string, x: number, frame: number, lift = 0, face?: Face): Run[] {
  const tile = blockRuns(MATERIALS.cobble, x + (CREATURE_BOX.width - TILE_W) / 2, TOP + 17, ELEVATION / 2)
  return [...tile, ...creatureRuns(lookFor(model, model), x, TOP - lift, frame, face)]
}

const caption = (text: string, middle: number) =>
  textRuns(text, middle - Math.floor(textWidth(text) / 2), EMOTE_STUDY_SIZE.height - 14, 'ink')

/** Slow breaths, and a z that grows as it drifts away. */
function resting(t: number): Run[] {
  const x = 22
  const zs = [0, 12, 24].flatMap((late) => {
    const age = (t + late) % LOOP
    if (age > 27) return []
    const sway = [0, 1, 2, 1][Math.floor(age / 4) % 4] ?? 0
    return sticker(age < 12 ? Z_SMALL : Z_BIG, x + 18 + Math.floor(age / 3) + sway, TOP + 4 - age, { z: 'cream' })
  })
  return [...stand('anthropic/claude', x, t % 18 < 9 ? 0 : 4, 0, 'asleep'), ...zs, ...caption('resting', x + 12)]
}

/** The buyer tosses a coin, and the seller hops as it lands. */
function trading(t: number): Run[] {
  const [buyer, seller] = [86, 130]
  const flight = 18
  const flying = t < flight
  const hop = [0, 3, 5, 6, 5, 3, 0][t - flight] ?? 0
  const along = t / flight
  const coin = flying
    ? sticker(
        COIN[t % COIN.length] as readonly string[],
        Math.round(buyer + 12 + (seller - buyer) * along),
        Math.round(TOP + 2 - Math.sin(along * Math.PI) * 24),
        { g: 'gold', c: 'cream' },
      )
    : []
  const sparks =
    !flying && t < flight + 9
      ? [
          [2, 0],
          [22, 3],
          [12, -6],
        ].flatMap(([dx = 0, dy = 0]) => sticker(SPARK, seller + dx, TOP + dy - (t - flight), { c: 'gold' }))
      : []
  return [
    ...stand('openai/gpt', buyer, 0, t < 3 ? 2 : 0, flying ? undefined : 'happy'),
    ...stand('mistral/large', seller, 0, hop, flying ? undefined : 'happy'),
    ...coin,
    ...sparks,
    ...caption('a trade', (buyer + seller) / 2 + 12),
  ]
}

/** A greeting that reaches nobody: it fizzles, and the creature shudders. */
function failing(t: number): Run[] {
  const x = 196
  const shaking = t >= 8 && t < 22
  const jolt = shaking ? (t % 2 === 0 ? -1 : 1) : 0
  const puff = t < 9 ? (PUFF[Math.floor(t / 3)] as readonly string[]) : undefined
  return [
    ...stand('gemini/pro', x + jolt, t >= 22 ? 4 : 0, 0, t >= 8 ? 'dizzy' : undefined),
    ...(puff ? sticker(puff, x - 8 - Math.floor(t / 2), TOP + 8 - Math.floor(t / 3), { c: 'cream' }) : []),
    ...(shaking ? sticker(MARK, x + 11, TOP - 9 - (t < 11 ? 2 : 0), { r: 'red' }) : []),
    ...(t >= 14 ? sticker(DROP, x + 22, TOP + 3 + Math.floor((t - 14) / 3), { w: 'waterLit', c: 'cream' }) : []),
    ...caption('it failed', x + 12),
  ]
}

export function EmoteStudy({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const lettered = useFont()
  const step = useStep(animate, 80)
  const runs = useCallback(
    (frame: number) => {
      if (!lettered) return []
      const t = (frame + STILL) % LOOP
      return [...resting(t), ...trading(t), ...failing(t)]
    },
    [lettered],
  )
  return <AnimatedLayer runs={runs} mode={mode} frame={step} />
}
