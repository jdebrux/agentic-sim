import type { Graphics } from 'pixi.js'
import { useCallback, useEffect, useState } from 'react'
import { BRANDS, lookFor } from './creature'
import { CREATURE_BOX, creatureRuns, IDLE_FRAMES } from './drawCreature'
import { textRuns, textWidth } from './font'
import { PALETTES } from './palette'
import { blockRuns, colourOf, ELEVATION, MATERIALS, type Run, TILE_W } from './pixels'

export const CREATURE_SHEET_SIZE = { width: 320, height: 180 } as const

interface Entry {
  label: string
  model: string | null
  id: string
}

const DESIGNED: readonly Entry[] = Object.keys(BRANDS).map((brand) => ({ label: brand, model: brand, id: 'a' }))

const GENERATED: readonly Entry[] = [
  { label: 'qwen', model: 'qwen/qwen2', id: 'a' },
  { label: 'xai', model: 'xai/grok', id: 'a' },
  { label: 'cohere', model: 'cohere/command', id: 'a' },
  { label: 'acme', model: 'acme/model', id: 'a' },
  { label: 'go a', model: null, id: 'go-agent-a' },
  { label: 'go b', model: null, id: 'go-agent-b' },
]

/** One provider, four agents: only the accessory differs. */
const SIBLINGS: readonly Entry[] = ['1', '2', '3', '4'].map((n) => ({
  label: `no.${n}`,
  model: 'anthropic/claude',
  id: `agent-${n}`,
}))

const ROWS: readonly { title: string; entries: readonly Entry[]; y: number }[] = [
  { title: 'designed', entries: DESIGNED, y: 12 },
  { title: 'generated', entries: GENERATED, y: 68 },
  { title: 'same provider', entries: SIBLINGS, y: 124 },
]

/** `stagger` offsets each creature's cycle so a row doesn't move in lockstep. */
export function creatureSheetRuns(frame: number, stagger = 0): Run[] {
  const runs: Run[] = []
  for (const { title, entries, y } of ROWS) {
    runs.push(...textRuns(title, 8, y - 6, 'ink'))
    for (const [i, entry] of entries.entries()) {
      const x = 14 + i * 50
      runs.push(...blockRuns(MATERIALS.cobble, x + (CREATURE_BOX.width - TILE_W) / 2, y + 17, ELEVATION / 2))
      runs.push(...creatureRuns(lookFor(entry.model, entry.id), x, y, frame + i * stagger))
      const labelX = x + Math.round((CREATURE_BOX.width - textWidth(entry.label)) / 2)
      runs.push(...textRuns(entry.label, labelX, y + 38, 'ink'))
    }
  }
  return runs
}

const FRAME_MS = 180

/** Steps through the idle cycle, holding still for people who prefer reduced motion. */
function useIdleFrame(animate: boolean): number {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setFrame((f) => (f + 1) % IDLE_FRAMES), FRAME_MS)
    return () => clearInterval(timer)
  }, [animate])
  return frame
}

export function CreatureSheet({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const frame = useIdleFrame(animate)
  const draw = useCallback(
    (g: Graphics) => {
      const palette = PALETTES[mode]
      g.clear()
      for (const run of creatureSheetRuns(frame, animate ? 3 : 0)) {
        // Labels are ink by day; at night ink would vanish into the sky.
        const paint = mode === 'night' && run.slot === 'ink' ? 'cream' : run.slot
        g.rect(run.x, run.y, run.w, 1).fill(colourOf(paint, palette))
      }
    },
    [mode, frame, animate],
  )
  return <pixiGraphics draw={draw} />
}
