import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook/react-vite'
import { configure } from 'storybook/test'
import '../src/index.css'
import { holdDrawing } from '../src/pixi/drawing'

// Stages draw asynchronously and can take seconds on a busy machine or in CI.
configure({ asyncUtilTimeout: 10_000 })

// Set by Vitest. Stories opened in a browser keep drawing.
const testing = '__vitest_browser__' in globalThis

export default definePreview({
  beforeEach: () => holdDrawing(false),
  // The test browser stays open on the last story, so its drawing MUST stop.
  afterEach: () => {
    if (testing) holdDrawing(true)
  },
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
