/**
 * Agents are drawn as small glossy creatures. Model vendors with a designed
 * look get it; everything else gets one generated from a hash of its name, so
 * the same name always produces the same creature.
 */

/** Creature colours sit outside the world palette and don't change at night, so agents stay easy to find. */
export interface Ramp {
  outline: number
  base: number
  shade: number
  shine: number
  accent: number
}

export type Shape = 'round' | 'tall' | 'wide' | 'drop' | 'square'
export type Topper =
  'none' | 'spark' | 'curl' | 'sparkle' | 'loops' | 'flame' | 'spout' | 'horns' | 'leaf' | 'ears' | 'antenna' | 'crown'
export type Eyes = 'round' | 'tall' | 'sleepy'
export type Idle = 'blink' | 'bounce' | 'glance' | 'sway' | 'lean' | 'dive'
export type Accessory = 'none' | 'blush' | 'bow' | 'freckles'

export interface Look {
  ramp: Ramp
  shape: Shape
  topper: Topper
  eyes: Eyes
  idle: Idle
  accessory: Accessory
}

const INK = 0x15102b
const ramp = (base: number, shade: number, shine: number, accent: number): Ramp => ({
  outline: INK,
  base,
  shade,
  shine,
  accent,
})

export const BRANDS = {
  anthropic: {
    ramp: ramp(0xd97757, 0xa14e45, 0xf6c3a8, 0xf4a37f),
    shape: 'round',
    topper: 'spark',
    eyes: 'tall',
    idle: 'blink',
  },
  openai: {
    ramp: ramp(0x4fc3a1, 0x2b8279, 0xc4f2dc, 0x86e0c3),
    shape: 'round',
    topper: 'curl',
    eyes: 'round',
    idle: 'bounce',
  },
  google: {
    ramp: ramp(0x4f8ff0, 0x3560b8, 0xc0dbff, 0xfbbc04),
    shape: 'drop',
    topper: 'sparkle',
    eyes: 'round',
    idle: 'glance',
  },
  meta: {
    ramp: ramp(0x6b6be8, 0x4444a8, 0xcacaff, 0x9d9df5),
    shape: 'wide',
    topper: 'loops',
    eyes: 'round',
    idle: 'sway',
  },
  mistral: {
    ramp: ramp(0xffaf1a, 0xe8620f, 0xffe58a, 0xfb4a14),
    shape: 'tall',
    topper: 'flame',
    eyes: 'tall',
    idle: 'lean',
  },
  deepseek: {
    ramp: ramp(0x2f4aa8, 0x1f2d6e, 0x8fb4ff, 0x9fe3ff),
    shape: 'wide',
    topper: 'spout',
    eyes: 'sleepy',
    idle: 'dive',
  },
} as const satisfies Record<string, Omit<Look, 'accessory'>>

export type Brand = keyof typeof BRANDS

/** Model families, checked before any vendor prefix: routers and OpenAI-compatible hosts serve other vendors' models. */
const FAMILIES: readonly [Brand, RegExp][] = [
  ['anthropic', /anthropic|claude/],
  ['google', /gemini|gemma|^google\//],
  ['meta', /(^|[^a-z])llama|^meta\//],
  ['mistral', /mistral|mixtral|codestral/],
  ['deepseek', /deepseek/],
  ['openai', /(^|\/)(chatgpt|gpt|o[134])([-.]|\d|$)|^openai$/],
]

/** Prefixes that say where a model runs, not who made it. */
const HOSTS = new Set([
  'openrouter',
  'together_ai',
  'groq',
  'bedrock',
  'vertex_ai',
  'azure',
  'ollama',
  'huggingface',
  'openai',
])

export const isBrand = (name: string): name is Brand => Object.hasOwn(BRANDS, name)

/** The vendor behind a LiteLLM-style model string such as `openrouter/anthropic/claude-x`. */
export function providerOf(model: string): string {
  const name = model.trim().toLowerCase()
  const family = FAMILIES.find(([, pattern]) => pattern.test(name))
  if (family) return family[0]
  const parts = name.split('/').filter(Boolean)
  const hosted = parts.length > 1 && HOSTS.has(parts[0] ?? '')
  const rest = hosted ? parts.slice(1) : parts
  // "qwen/qwen2-72b" and a bare "qwen2-72b" are the same family.
  return rest.length > 1 ? (rest[0] ?? name) : (/^[a-z]+/.exec(rest[0] ?? '')?.[0] ?? name)
}

/** FNV-1a. */
export function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** Hues and toppers reserved for brands never appear here. */
export const GENERATED_RAMPS: readonly Ramp[] = [
  ramp(0xef6a66, 0x993556, 0xfbc0c0, 0xffa09a),
  ramp(0xe069b8, 0x8f3b86, 0xfcc6ea, 0xff9ad8),
  ramp(0x8fce4a, 0x4a8a3c, 0xe2f8a8, 0xc3ee6a),
  ramp(0xa96bd6, 0x653a96, 0xe4c4f8, 0xd29cf5),
  ramp(0xc08a5a, 0x7d5140, 0xf0d2ac, 0xe3b27c),
  ramp(0x9aa6bc, 0x5b6482, 0xe6ecf8, 0xc4cee0),
  ramp(0xd8d25a, 0x93822f, 0xfaf7b8, 0xf0ea80),
  ramp(0x9e3b44, 0x641f36, 0xe07a70, 0xf2c14e),
]

const SHAPES: readonly Shape[] = ['round', 'tall', 'wide', 'drop', 'square']
const TOPPERS: readonly Topper[] = ['none', 'horns', 'leaf', 'ears', 'antenna', 'crown']
const EYES: readonly Eyes[] = ['round', 'tall', 'sleepy']
const IDLES: readonly Idle[] = ['blink', 'bounce', 'glance', 'sway', 'lean']
const ACCESSORIES: readonly Accessory[] = ['none', 'blush', 'bow', 'freckles']

const pick = <T>(items: readonly T[], seed: string): T => items[hash(seed) % items.length] as T

/**
 * The look for an agent. `model` is self-reported and may be missing, in which
 * case the agent ID seeds the creature. Agents sharing a provider differ by an
 * accessory chosen from their ID.
 */
export function lookFor(model: string | null, agentId: string): Look {
  const provider = model?.trim() ? providerOf(model) : null
  const accessory = pick(ACCESSORIES, `accessory:${agentId}`)
  if (provider && isBrand(provider)) return { ...BRANDS[provider], accessory }
  const seed = provider ?? agentId
  return {
    ramp: pick(GENERATED_RAMPS, `ramp:${seed}`),
    shape: pick(SHAPES, `shape:${seed}`),
    topper: pick(TOPPERS, `topper:${seed}`),
    eyes: pick(EYES, `eyes:${seed}`),
    idle: pick(IDLES, `idle:${seed}`),
    accessory,
  }
}
