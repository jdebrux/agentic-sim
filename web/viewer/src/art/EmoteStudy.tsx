/** The ways creatures act out what they do, side by side. */
import { useCallback } from 'react'
import {
  ACT_FRAMES,
  buying,
  coin,
  effectRuns,
  FRAME_MS,
  failing,
  type Part,
  type Pose,
  resting,
  STILL_FRAME,
  selling,
} from './acts'
import { lookFor } from './creature'
import { CREATURE_BOX, creatureRuns } from './drawCreature'
import { textRuns, textWidth, useFont } from './font'
import { AnimatedLayer } from './layers'
import { blockRuns, ELEVATION, MATERIALS, type Run, TILE_W } from './pixels'
import { useStep } from './useStep'

export const EMOTE_STUDY_SIZE = { width: 240, height: 112 } as const

/** Top of the creatures' boxes. */
const TOP = 48

const parts = (list: readonly Part[], x: number, y: number): Run[] =>
  list.flatMap((part) =>
    effectRuns(part.effect).map((run) => ({ ...run, x: run.x + x + part.x, y: run.y + y + part.y })),
  )

function stand(model: string, x: number, pose: Pose): Run[] {
  const tile = blockRuns(MATERIALS.cobble, x + (CREATURE_BOX.width - TILE_W) / 2, TOP + 17, ELEVATION / 2)
  const creature = creatureRuns(lookFor(model, model), x + pose.jolt, TOP - pose.lift, pose.idle, pose.face)
  return [...tile, ...creature, ...parts(pose.parts, x, TOP - pose.lift)]
}

const caption = (text: string, middle: number) =>
  textRuns(text, middle - Math.floor(textWidth(text) / 2), EMOTE_STUDY_SIZE.height - 14, 'ink')

function acts(t: number): Run[] {
  const [sleeper, buyer, seller, clumsy] = [22, 86, 130, 196]
  return [
    ...stand('anthropic/claude', sleeper, resting(t)),
    ...caption('resting', sleeper + 12),
    ...stand('openai/gpt', buyer, buying(t)),
    ...stand('mistral/large', seller, selling(t)),
    ...parts(coin(t, { x: buyer, y: TOP }, { x: seller, y: TOP }), 0, 0),
    ...caption('a trade', (buyer + seller) / 2 + 12),
    ...stand('gemini/pro', clumsy, failing(t)),
    ...caption('it failed', clumsy + 12),
  ]
}

export function EmoteStudy({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const lettered = useFont()
  const step = useStep(animate, FRAME_MS)
  const runs = useCallback((frame: number) => (lettered ? acts((frame + STILL_FRAME) % ACT_FRAMES) : []), [lettered])
  return <AnimatedLayer runs={runs} mode={mode} frame={step} />
}
