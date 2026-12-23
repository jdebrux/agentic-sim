import { Texture } from 'pixi.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { GeneratedWorld } from './GeneratedWorld'

const frames = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve))
}

// Strict Mode runs effect cleanups on mount. The app runs in it in development.
it('keeps its textures in Strict Mode, and frees them when it goes', async () => {
  const destroy = vi.spyOn(Texture.prototype, 'destroy')
  const host = document.createElement('div')
  host.style.cssText = 'width: 640px; height: 360px'
  document.body.append(host)
  const root = createRoot(host)
  root.render(
    <StrictMode>
      <GeneratedWorld seed={1} mode="day" animate={false} demo={false} />
    </StrictMode>,
  )
  await expect.poll(() => host.querySelector('[data-ready] canvas'), { timeout: 30_000 }).toBeTruthy()
  await frames(4)

  expect(destroy).not.toHaveBeenCalled()

  root.unmount()
  await frames(4)
  expect(destroy).toHaveBeenCalled()
  host.remove()
})
