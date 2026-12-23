import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import { RunPicker } from './RunPicker'

const runs = [
  { id: '20261223T200445.330534000', status: 'completed', ticks: 120 },
  { id: '20261223T210119.100000000', status: 'running', ticks: 7 },
]

const meta = preview.meta({
  component: RunPicker,
  args: { runs, selected: undefined, onChoose: fn() },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', position: 'relative' }}>
        <Story />
      </div>
    ),
  ],
})

export const Choosing = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const picker = canvas.getByRole('combobox', { name: 'Run' })
    await expect(canvas.getAllByRole('option')[1]).toHaveTextContent('21:01:19 · running · tick 7')

    await userEvent.selectOptions(picker, runs[0]?.id ?? '')

    await expect(args.onChoose).toHaveBeenCalledWith(runs[0]?.id)
  },
})

export const Watching = meta.story({ args: { selected: runs[1]?.id } })
export const NoRuns = meta.story({ args: { runs: [] } })
export const Loading = meta.story({ args: { runs: undefined } })
export const Forgotten = meta.story({ args: { selected: 'gone' } })
