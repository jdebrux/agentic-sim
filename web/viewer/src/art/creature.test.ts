import { describe, expect, it } from 'vitest'
import { CREATURE_SHEET_SIZE, creatureSheetRuns } from './CreatureSheet'
import { BRANDS, GENERATED_RAMPS, lookFor, providerOf } from './creature'
import { CREATURE_BOX, creatureRuns, IDLE_FRAMES } from './drawCreature'

describe('providerOf', () => {
  it.each([
    ['anthropic/claude-sonnet', 'anthropic'],
    ['openrouter/anthropic/claude-x', 'anthropic'],
    ['gpt-4o', 'openai'],
    ['openai/o3-mini', 'openai'],
    ['gemini/gemini-pro', 'google'],
    ['ollama/llama3', 'meta'],
    ['ollama/mixtral', 'mistral'],
    ['together_ai/deepseek-ai/DeepSeek-V3', 'deepseek'],
    // An OpenAI-compatible host serving someone else's model is not OpenAI.
    ['openai/qwen2-72b', 'qwen'],
    ['qwen/qwen2-72b', 'qwen'],
    ['qwen2-72b', 'qwen'],
  ])('%s → %s', (model, provider) => {
    expect(providerOf(model)).toBe(provider)
  })
})

describe('lookFor', () => {
  it('gives designed providers their look', () => {
    expect(lookFor('claude-x', 'a')).toMatchObject(BRANDS.anthropic)
  })

  it('is deterministic, and shared by every agent of an unknown provider', () => {
    const { accessory: _a, ...first } = lookFor('acme/one', 'agent-1')
    const { accessory: _b, ...second } = lookFor('acme/two', 'agent-2')
    expect(first).toEqual(second)
    expect(lookFor('acme/one', 'agent-1')).toEqual(lookFor('acme/one', 'agent-1'))
  })

  it('seeds from the agent id when no model is known', () => {
    const looks = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => JSON.stringify(lookFor(null, id)))
    expect(new Set(looks).size).toBeGreaterThan(3)
  })

  it('never generates a brand colour', () => {
    const brandColours = new Set<number>(Object.values(BRANDS).map((b) => b.ramp.base))
    for (const ramp of GENERATED_RAMPS) expect(brandColours.has(ramp.base)).toBe(false)
  })
})

describe('creatureRuns', () => {
  it('keeps every look and frame inside its box', () => {
    const models = [...Object.keys(BRANDS), ...Array.from({ length: 200 }, (_, i) => `vendor${i}/m`)]
    const outside: string[] = []
    for (const [i, model] of models.entries()) {
      const look = lookFor(model, `agent-${i}`)
      for (let frame = 0; frame < IDLE_FRAMES; frame++) {
        for (const run of creatureRuns(look, 0, 0, frame)) {
          if (run.x < 0 || run.x + run.w > CREATURE_BOX.width || run.y < 0 || run.y >= CREATURE_BOX.height) {
            outside.push(`${model} frame ${frame}: ${run.x},${run.y}`)
          }
        }
      }
    }
    expect(outside.slice(0, 5)).toEqual([])
  })

  it('fits the sheet', () => {
    for (const run of creatureSheetRuns(0)) {
      expect(run.x >= 0 && run.x + run.w <= CREATURE_SHEET_SIZE.width && run.y < CREATURE_SHEET_SIZE.height).toBe(true)
    }
  })
})
