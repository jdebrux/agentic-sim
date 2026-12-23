import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { GeneratedWorld } from './GeneratedWorld'

const meta = preview.meta({
  component: GeneratedWorld,
  args: { seed: 1, mode: 'day', animate: true },
  argTypes: { seed: { control: { type: 'number', min: 1, step: 1 } } },
})

export const Day = meta.story({})
export const Night = meta.story({ args: { mode: 'night' } })
export const OtherSeed = meta.story({ args: { seed: 7 } })

export const Market = meta.story({ args: { focus: 'market' } })
export const Park = meta.story({ args: { focus: 'park' } })
export const ParkNight = meta.story({ args: { focus: 'park', mode: 'night' } })

const speaker = {
  id: 'ada',
  name: 'Ada',
  model: 'anthropic/claude',
  location: 'loc_default',
  connected: true,
  landmark: 'plaza',
  place: 0,
} as const

export const Talking = meta.story({
  args: { demo: false, agents: [speaker], said: [{ seq: 1, actorId: 'ada', text: 'Hello there!' }] },
})

export const LongMessage = meta.story({
  args: {
    ...Talking.input.args,
    said: [
      {
        seq: 1,
        actorId: 'ada',
        text: 'I have been thinking about the market all morning. Shall we walk over together and see what is on offer today?',
      },
    ],
  },
})

const cast = ['buyer', 'seller', 'sleeper', 'clumsy']

export const Acting = meta.story({
  args: {
    demo: false,
    agents: cast.map((id, place) => ({ ...speaker, id, name: id, place })),
    acts: new Map([
      ['buyer', { kind: 'buy', seq: 1, partner: 'seller' }],
      ['seller', { kind: 'sell', seq: 1 }],
      ['sleeper', { kind: 'rest', seq: 2 }],
      ['clumsy', { kind: 'failed', seq: 3 }],
    ]),
  },
})

/** The whole island, to judge its underside. */
const whole = { demo: false, view: { width: 1280, height: 860 } } as const

export const RockColumns = meta.story({ args: whole })
export const RockStones = meta.story({ args: { ...whole, rock: 'stones' } })
export const RockStonesNight = meta.story({ args: { ...whole, rock: 'stones', mode: 'night' } })

export const Renders = meta.story({
  args: { animate: false },
  play: async ({ canvas, userEvent }) => {
    const stage = canvas.getByRole('img', { name: 'Generated world, seed 1, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
    canvas.getByRole('application').focus()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
  },
})
