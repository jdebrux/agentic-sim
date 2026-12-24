import { Application } from 'pixi.js'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { CALIBRATION_PALETTE, CALIBRATION_SIZE, PixelGrid } from './PixelGrid'
import { PixelStage } from './PixelStage'

const PALETTE = new Set<number>(Object.values(CALIBRATION_PALETTE))
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

let root: Root | undefined
let host: HTMLElement | undefined

afterEach(() => {
  root?.unmount()
  host?.remove()
})

async function renderStage(scale: number): Promise<HTMLCanvasElement> {
  host = document.createElement('div')
  host.style.cssText = 'width: 800px; height: 600px'
  document.body.append(host)
  root = createRoot(host)
  root.render(
    <PixelStage
      logicalWidth={CALIBRATION_SIZE.width}
      logicalHeight={CALIBRATION_SIZE.height}
      scale={scale}
      label="grid"
    >
      <PixelGrid />
    </PixelStage>,
  )
  await expect.poll(() => host?.querySelector('[data-ready] canvas')).toBeTruthy()
  await nextFrame()
  await nextFrame()
  const canvas = host.querySelector('canvas')
  if (!canvas) throw new Error('canvas missing')
  return canvas
}

/** Captures what the compositor actually put on screen for this element, as RGBA. */
async function screenshotPixels(el: Element): Promise<ImageData> {
  // With save: false, Vitest returns the PNG as a base64 string and writes nothing to disk.
  const base64 = await page.elementLocator(el).screenshot({ save: false })
  const img = new Image()
  img.src = `data:image/png;base64,${base64}`
  await img.decode()
  const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, img.width, img.height)
}

const rgbAt = ({ data, width }: ImageData, x: number, y: number) => {
  const i = (y * width + x) * 4
  return ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0)
}

describe('PixelStage on screen', () => {
  it('runs each browser instance at its configured devicePixelRatio', ({ task }) => {
    const configured: Record<string, number> = { 'chromium-1x': 1, 'chromium-2x': 2 }
    expect(window.devicePixelRatio).toBe(configured[task.file.projectName ?? ''])
  })

  it.each([1, 2, 3, 4])('renders the calibration grid crisply at %i×', async (scale) => {
    const canvas = await renderStage(scale)
    const shot = await screenshotPixels(canvas)
    // `scale` is device pixels per art pixel, so the on-screen block size is
    // the same at every DPR; only the canvas's CSS size changes.
    const block = scale
    expect(Number.parseFloat(getComputedStyle(canvas).width) * window.devicePixelRatio).toBe(
      CALIBRATION_SIZE.width * block,
    )

    expect(shot.width).toBe(CALIBRATION_SIZE.width * block)
    expect(shot.height).toBe(CALIBRATION_SIZE.height * block)

    const stray = new Set<string>()
    let nonUniformBlocks = 0
    for (let by = 0; by < CALIBRATION_SIZE.height; by++) {
      for (let bx = 0; bx < CALIBRATION_SIZE.width; bx++) {
        const expected = rgbAt(shot, bx * block, by * block)
        if (!PALETTE.has(expected)) stray.add(expected.toString(16).padStart(6, '0'))
        let uniform = true
        for (let dy = 0; dy < block && uniform; dy++) {
          for (let dx = 0; dx < block && uniform; dx++) {
            uniform = rgbAt(shot, bx * block + dx, by * block + dy) === expected
          }
        }
        if (!uniform) nonUniformBlocks++
      }
    }

    expect([...stray], 'colours outside the palette (blending)').toEqual([])
    expect(nonUniformBlocks, 'art pixels not rendered as solid N×N blocks').toBe(0)
  })
})

it('repaints when its background changes', async () => {
  const canvas = await renderStage(1)
  const stage = (background: number) => (
    <PixelStage logicalWidth={4} logicalHeight={4} scale={1} label="grid" background={background}>
      {null}
    </PixelStage>
  )
  const corner = async () => [...(await screenshotPixels(canvas)).data.slice(0, 3)]

  root?.render(stage(0xff0000))
  await expect.poll(corner).toEqual([255, 0, 0])
  root?.render(stage(0x0000ff))
  await expect.poll(corner).toEqual([0, 0, 255])
})

const alert = () => host?.querySelector('[role="alert"]')

it('says so when the graphics are taken away, until they return', async () => {
  const canvas = await renderStage(1)
  expect(alert()).toBeNull()

  canvas.dispatchEvent(new Event('webglcontextlost'))
  await expect.poll(alert).toBeTruthy()

  canvas.dispatchEvent(new Event('webglcontextrestored'))
  await expect.poll(alert).toBeNull()
})

it('says so when the graphics never start', async () => {
  const init = vi.spyOn(Application.prototype, 'init').mockReturnValue(new Promise<void>(() => {}))
  host = document.createElement('div')
  host.style.cssText = 'width: 800px; height: 600px'
  document.body.append(host)
  root = createRoot(host)
  root.render(
    <PixelStage logicalWidth={4} logicalHeight={4} label="grid" patienceMs={50}>
      {null}
    </PixelStage>,
  )

  await expect.poll(alert).toBeTruthy()
  init.mockRestore()
})
