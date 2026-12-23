import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'
import { PALETTES, type Palette } from './palette'
import { colourOf, type Run } from './pixels'

type Mode = 'day' | 'night'

export function paint(g: Graphics, runs: readonly Run[], palette: Palette) {
  g.clear()
  for (const run of runs) g.rect(run.x, run.y, run.w, 1).fill(colourOf(run.slot, palette))
}

/** One Graphics per thing, so an idle step only redraws what moves. */
export function Layer({ runs, mode }: { runs: (frame: number) => readonly Run[]; mode: Mode }) {
  const draw = useCallback((g: Graphics) => paint(g, runs(0), PALETTES[mode]), [runs, mode])
  return <pixiGraphics draw={draw} />
}

export function AnimatedLayer({
  runs,
  mode,
  frame,
}: {
  runs: (frame: number) => readonly Run[]
  mode: Mode
  frame: number
}) {
  const draw = useCallback((g: Graphics) => paint(g, runs(frame), PALETTES[mode]), [runs, mode, frame])
  return <pixiGraphics draw={draw} />
}
