import { describe, expect, it } from 'vitest'
import { innRuns, STUDY_SIZE } from './InnStudy'
import { INN } from './inn'
import { type Model, renderModel } from './solid'

const faces = { top: 'cream', left: 'wood', right: 'earth' } as const
const box = (w: number, d: number): Model => ({ from: [0, 0, 0], to: [w, d, 1], at: () => faces })

describe('renderModel', () => {
  it('draws one voxel as three faces inside an ink outline', () => {
    const runs = renderModel(box(1, 1))
    const slots = (y: number) => runs.filter((r) => r.y === y).map((r) => `${r.slot}:${r.w}`)
    expect(slots(-2)).toEqual(['ink:1', 'cream:4', 'ink:1'])
    expect(slots(-1)).toEqual(['ink:1', 'wood:2', 'earth:2', 'ink:1'])
  })

  it('matches the ground tile: 8×8 voxels are 32 px wide', () => {
    const inner = renderModel(box(8, 8)).filter((r) => r.slot !== 'ink')
    expect(Math.max(...inner.map((r) => r.x + r.w)) - Math.min(...inner.map((r) => r.x))).toBe(32)
  })

  it('gives the inn lit windows to swap at night', () => {
    expect(renderModel(INN).some((r) => r.slot === 'glow')).toBe(true)
  })

  it('keeps the study inside its buffer', () => {
    for (const run of innRuns()) {
      expect(run.x).toBeGreaterThanOrEqual(0)
      expect(run.x + run.w).toBeLessThanOrEqual(STUDY_SIZE.width)
      expect(run.y).toBeGreaterThanOrEqual(0)
      expect(run.y).toBeLessThan(STUDY_SIZE.height)
    }
  })
})
