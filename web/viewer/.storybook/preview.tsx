import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook/react-vite'
import { configure } from 'storybook/test'
import '../src/index.css'

// Stages draw asynchronously and can take seconds on a busy machine or in CI.
configure({ asyncUtilTimeout: 10_000 })

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  parameters: {
    layout: 'fullscreen',
    backgrounds: {
      options: {
        void: { name: 'void', value: 'var(--void)' },
      },
    },
  },
  initialGlobals: { backgrounds: { value: 'void' } },
})
