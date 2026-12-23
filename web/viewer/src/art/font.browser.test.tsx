import { beforeAll, describe, expect, it } from 'vitest'
import { CREATURE_SHEET_SIZE, creatureSheetRuns } from './CreatureSheet'
import { ASCENT, CAP_HEIGHT, DESCENT, loadFont, readable, textRuns, textWidth } from './font'

const rows = (text: string) => textRuns(text, 0, 0, 'ink').map((run) => run.y)

describe('pixel text', () => {
  beforeAll(() => loadFont())

  it('draws capitals on whole rows', () => {
    expect([Math.min(...rows('HELLO')), Math.max(...rows('HELLO'))]).toEqual([0, CAP_HEIGHT - 1])
  })

  it('keeps accents and tails inside the line', () => {
    const all = rows('ÅÉgjy')
    expect(Math.min(...all)).toBeGreaterThanOrEqual(-ASCENT)
    expect(Math.max(...all)).toBeLessThan(CAP_HEIGHT + DESCENT)
  })

  it('stays within the measured width', () => {
    for (const run of textRuns('Zoë & José: 99%', 0, 0, 'ink')) {
      expect(run.x + run.w).toBeLessThanOrEqual(textWidth('Zoë & José: 99%'))
    }
  })

  it('shows a question mark for what the font lacks', () => {
    expect(readable('hi 🦊\nyou')).toBe('hi ? you')
  })

  it('keeps the creature sheet labels inside the sheet', () => {
    for (const run of creatureSheetRuns(0)) {
      expect(run.x >= 0 && run.x + run.w <= CREATURE_SHEET_SIZE.width && run.y < CREATURE_SHEET_SIZE.height).toBe(true)
    }
  })
})
