/**
 * Draws the README header from the game's own art, by day and by night.
 * Run with `pnpm readme:header`.
 */
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const OUT = new URL('../../../docs/assets/', import.meta.url)

/** One creature per model family, then one the game makes up for an unknown provider. */
const CAST = [
  'anthropic/claude',
  'openai/gpt',
  'google/gemini',
  'meta/llama',
  'mistral/mistral',
  'deepseek/deepseek',
  'qwen/qwen',
]

/** Runs in the page, where the art can be baked on a canvas. */
async function draw({ cast, base }) {
  const load = (path) => import(`${base}src/${path}`)
  const [scene, creature, drawing, pixels, palette, font] = await Promise.all(
    ['world/scene.ts', 'art/creature.ts', 'art/drawCreature.ts', 'art/pixels.ts', 'art/palette.ts', 'art/font.ts'].map(
      load,
    ),
  )
  await font.loadFont()

  const hex = (colour) => `#${colour.toString(16).padStart(6, '0')}`
  /** One path per colour keeps the file small. */
  const paths = (runs, colours) => {
    const byColour = new Map()
    for (const { x, y, w, slot } of runs) {
      const fill = hex(pixels.colourOf(slot, colours))
      byColour.set(fill, `${byColour.get(fill) ?? ''}M${x} ${y}h${w}v1h-${w}z`)
    }
    return [...byColour].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')
  }

  const header = (mode) => {
    const colours = palette.PALETTES[mode]
    const world = scene.buildScene(1, mode, false)

    const canvas = document.createElement('canvas')
    canvas.width = world.width
    canvas.height = world.height
    const paint = canvas.getContext('2d', { willReadFrequently: true })
    for (const { image, x, y } of [...world.ground, ...world.sprites.sort((a, b) => a.depth - b.depth)]) {
      paint.drawImage(image, x, y)
    }
    const { data } = paint.getImageData(0, 0, canvas.width, canvas.height)
    const box = { left: canvas.width, top: canvas.height, right: 0, bottom: 0 }
    for (let i = 3; i < data.length; i += 4) {
      if (!data[i]) continue
      const x = (i >> 2) % canvas.width
      const y = Math.floor((i >> 2) / canvas.width)
      box.left = Math.min(box.left, x)
      box.right = Math.max(box.right, x + 1)
      box.top = Math.min(box.top, y)
      box.bottom = Math.max(box.bottom, y + 1)
    }
    const island = document.createElement('canvas')
    island.width = box.right - box.left
    island.height = box.bottom - box.top
    island.getContext('2d').drawImage(canvas, -box.left, -box.top)

    const width = island.width + 40
    const height = island.height + 280
    const ink = mode === 'day' ? 0x14121c : 0xf6e7c8
    const title = font.textRuns('agentic-sim', 0, 0, ink)
    const titleScale = 14
    const titleLeft = Math.round((width - font.textWidth('agentic-sim') * titleScale) / 2)
    const said = world.bubble(['Bring your own brain.'])
    const slot = (width - 40) / cast.length
    // The bubble is placed from the tip of its tail, just over the first creature.
    const tip = { x: 20 + slot / 2, y: height - drawing.CREATURE_BOX.height * 5 - 8 }
    const bubble = {
      x: Math.max(8, Math.round(tip.x + said.x * 3)),
      y: Math.round(tip.y + said.y * 3),
      width: said.image.width * 3,
      height: said.image.height * 3,
    }

    const residents = cast.map((model, n) => {
      const look = creature.lookFor(model, model)
      const scale = 5
      const x = Math.round(20 + slot * n + (slot - drawing.CREATURE_BOX.width * scale) / 2)
      const y = height - drawing.CREATURE_BOX.height * scale - 4
      const frames = Array.from({ length: drawing.IDLE_FRAMES }, (_, frame) => {
        // Each creature starts elsewhere in its idle, so the line doesn't move as one.
        const delay = ((frame + n * 3) % drawing.IDLE_FRAMES) * 0.2 - 1.6
        const runs = drawing.creatureRuns(look, 0, 0, frame)
        return `<g class="f${frame === 0 ? ' still' : ''}" style="animation-delay:${delay.toFixed(1)}s">${paths(runs, colours)}</g>`
      })
      return `<g transform="translate(${x} ${y}) scale(${scale})">${frames.join('')}</g>`
    })

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="agentic-sim: creatures on a floating island. Bring your own brain.">
<style>
.f{visibility:hidden;animation:f 1.6s step-end infinite}
@keyframes f{0%{visibility:visible}12.5%{visibility:hidden}}
@media (prefers-reduced-motion:reduce){.f{animation:none}.still{visibility:visible}}
</style>
<rect width="${width}" height="${height}" rx="12" fill="${hex(colours.sky)}"/>
<image x="20" y="128" width="${island.width}" height="${island.height}" href="${island.toDataURL()}"/>
<g transform="translate(${titleLeft} 36) scale(${titleScale})" shape-rendering="crispEdges">${paths(title, colours)}</g>
<image x="${bubble.x}" y="${bubble.y}" width="${bubble.width}" height="${bubble.height}" style="image-rendering:pixelated" href="${said.image.toDataURL()}"/>
<g shape-rendering="crispEdges">${residents.join('')}</g>
</svg>
`
  }

  return { day: header('day'), night: header('night') }
}

const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const url = server.resolvedUrls.local[0]
  // A plain file: opening the app itself would call the server.
  await page.goto(`${url}tiny5-OFL.txt`)
  const drawn = await page.evaluate(draw, { cast: CAST, base: server.config.base })
  for (const [mode, svg] of Object.entries(drawn)) await writeFile(new URL(`header-${mode}.svg`, OUT), svg)
} finally {
  await browser.close()
  await server.close()
}
