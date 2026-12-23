/// <reference types="vitest/config" />
import path from 'node:path'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vite'

/** simserver, which owns the API. The viewer only observes it. */
const SIMSERVER = process.env.SIMSERVER_URL ?? 'http://localhost:8080'

const chromium = () => ({
  enabled: true,
  headless: true,
  provider: playwright({}),
  instances: [{ browser: 'chromium' as const }],
})

export default defineConfig({
  // Served by simserver at /ui/ (see internal/api/ui.go).
  base: '/ui/',
  plugins: [react()],
  // Found late, a dependency is rebuilt mid-test and React is loaded twice.
  optimizeDeps: { include: ['zustand', 'zustand/vanilla'] },
  server: {
    proxy: {
      '/simulate': SIMSERVER,
      '/health': SIMSERVER,
      '/metrics': SIMSERVER,
    },
  },
  build: {
    outDir: 'dist',
    // Keep dist/.gitkeep so `go build` always has something to embed.
    emptyOutDir: false,
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['src/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.tsx'],
          browser: {
            ...chromium(),
            // Pixel-exactness must also hold on high-density (Retina) screens.
            instances: [
              { browser: 'chromium', name: 'chromium-1x' },
              {
                browser: 'chromium',
                name: 'chromium-2x',
                provider: playwright({ contextOptions: { deviceScaleFactor: 2 } }),
              },
            ],
          },
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') })],
        // MUST exceed the preview's asyncUtilTimeout, so a failed wait reports itself.
        test: { name: 'storybook', browser: chromium(), testTimeout: 30_000 },
      },
    ],
  },
})
