import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { SeedSheet } from './SeedSheet'

const meta = preview.meta({
  component: SeedSheet,
  args: { seeds: [1, 7, 23, 42], mode: 'day' },
})

export const Day = meta.story({})

export const Night = meta.story({
  args: { mode: 'night' },
  play: async ({ canvas }) => {
    const island = canvas.getByRole('img', { name: 'Island from seed 1' })
    await waitFor(() => expect(island).toHaveAttribute('data-ready'))
  },
})
