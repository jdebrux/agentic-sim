/** Icons for what an agent is doing, drawn to sit on a cream badge. */
import type { PixelMap } from './pixels'

const legend = { o: 'ink', c: 'cream', g: 'gold', r: 'red' } as const

export const EMOTE_ICONS = {
  trade: {
    legend,
    rows: ['..ooo..', '.occgo.', 'ocgoggo', 'ocgoggo', 'oggoggo', '.ogggo.', '..ooo..'],
  },
  rest: {
    legend,
    rows: ['ooooo', '...oo', '..oo.', '.oo..', 'oo...', 'ooooo'],
  },
  failed: {
    legend,
    rows: ['rr', 'rr', 'rr', 'rr', '..', 'rr', 'rr'],
  },
} as const satisfies Record<string, PixelMap>
