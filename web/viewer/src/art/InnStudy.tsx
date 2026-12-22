import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'
import { lookFor } from './creature'
import { CREATURE_BOX, creatureRuns } from './drawCreature'
import { INN } from './inn'
import { PALETTES } from './palette'
import { blockRuns, colourOf, ELEVATION, MATERIALS, mapRuns, type Run, TILE_H, TILE_W } from './pixels'
import { renderModel } from './solid'
import { HOUSE, LANTERN } from './sprites'

export const STUDY_SIZE = { width: 240, height: 160 } as const

const COLS = 6
const ROWS = 4
/** Top vertex of ground tile (0, 0). */
const ORIGIN = { x: 100, y: 60 }

/** Screen position of the ground point `(x, y)`, in voxels. */
const ground = (x: number, y: number) => ({ x: ORIGIN.x + (x - y) * 2, y: ORIGIN.y + x + y })

const move = (runs: Run[], by: { x: number; y: number }) =>
  runs.map((run) => ({ ...run, x: run.x + by.x, y: run.y + by.y }))

/** The shape-built inn on cobbles, with the old flat house beside it for comparison. */
export function innRuns(): Run[] {
  const runs: Run[] = []
  for (let sum = 0; sum < COLS + ROWS - 1; sum++) {
    for (let col = 0; col < COLS; col++) {
      const row = sum - col
      if (row < 0 || row >= ROWS) continue
      const x = ORIGIN.x + ((col - row) * TILE_W) / 2 - TILE_W / 2
      const y = ORIGIN.y + ((col + row) * TILE_H) / 2
      runs.push(...blockRuns(MATERIALS.cobble, x, y, ELEVATION))
    }
  }

  runs.push(...move(renderModel(INN), ground(8, 2)))

  const door = ground(19, 25)
  runs.push(...creatureRuns(lookFor('anthropic', 'guest'), door.x - CREATURE_BOX.width / 2, door.y - 22))
  const lamp = ground(10, 28)
  runs.push(...mapRuns(LANTERN, lamp.x - 2, lamp.y - 10))

  runs.push(...mapRuns(HOUSE, 4, 130))
  return runs
}

export function InnStudy({ mode }: { mode: 'day' | 'night' }) {
  const draw = useCallback(
    (g: Graphics) => {
      g.clear()
      for (const run of innRuns()) g.rect(run.x, run.y, run.w, 1).fill(colourOf(run.slot, PALETTES[mode]))
    },
    [mode],
  )
  return <pixiGraphics draw={draw} />
}
