import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { HighlandStudy } from './HighlandStudy'

const meta = preview.meta({
  component: HighlandStudy,
  args: { mode: 'day' },
})

export const Day = meta.story({})

export const Night = meta.story({
  args: { mode: 'night' },
  play: async ({ canvas }) => {
    const stage = canvas.getByRole('img', { name: 'Highland study, night' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
