import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'
import { backgroundRuns, ITEMS } from './market'
import { PALETTES, type Palette } from './palette'
import { colourOf, type Run } from './pixels'
import { useIdleFrame } from './useIdleFrame'

function paint(g: Graphics, runs: readonly Run[], palette: Palette) {
  g.clear()
  for (const run of runs) g.rect(run.x, run.y, run.w, 1).fill(colourOf(run.slot, palette))
}

/** One Graphics per thing, so an idle step only redraws the creatures. */
function Layer({ runs, mode }: { runs: (frame: number) => Run[]; mode: 'day' | 'night' }) {
  const draw = useCallback((g: Graphics) => paint(g, runs(0), PALETTES[mode]), [runs, mode])
  return <pixiGraphics draw={draw} />
}

function AnimatedLayer({
  runs,
  mode,
  frame,
}: {
  runs: (frame: number) => Run[]
  mode: 'day' | 'night'
  frame: number
}) {
  const draw = useCallback((g: Graphics) => paint(g, runs(frame), PALETTES[mode]), [runs, mode, frame])
  return <pixiGraphics draw={draw} />
}

export function MarketSquare({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const frame = useIdleFrame(animate)
  const background = useCallback((g: Graphics) => paint(g, backgroundRuns(mode), PALETTES[mode]), [mode])
  return (
    <>
      <pixiGraphics draw={background} />
      {ITEMS.map((item) =>
        item.animated ? (
          <AnimatedLayer key={item.id} runs={item.runs} mode={mode} frame={frame} />
        ) : (
          <Layer key={item.id} runs={item.runs} mode={mode} />
        ),
      )}
    </>
  )
}
