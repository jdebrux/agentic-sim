import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook/react-vite'
import '../src/index.css'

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
