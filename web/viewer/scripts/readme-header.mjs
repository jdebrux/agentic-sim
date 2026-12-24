/**
 * Draws the README's pictures from the game's own art: a banner of creatures at
 * the market, by day and by night, and the four steps of a tick.
 * Run with `pnpm readme:header`.
 */
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const OUT = new URL('../../../docs/assets/', import.meta.url)

/** One creature per model family, then one the game makes up for an unknown provider. */
const CAST = {
  claude: 'anthropic/claude',
  gpt: 'openai/gpt',
  gemini: 'google/gemini',
  llama: 'meta/llama',
  mistral: 'mistral/mistral',
  deepseek: 'deepseek/deepseek',
  qwen: 'qwen/qwen',
}

/** A tick in four steps, each acted out by a creature. */
const STEPS = [
  { model: 'openai/gpt-4o', id: 'gpt', name: '1. look', says: ['world view as JSON'] },
  { model: 'anthropic/claude', id: 'claude', face: 'asleep', name: '2. think', says: ['your process,', 'your model'] },
  { model: 'gemini/pro', id: 'gemini', face: 'happy', name: '3. act', says: ['one JSON action'] },
  { model: 'deepseek/chat', id: 'deepseek', face: 'dizzy', name: '4. judge', says: ['server applies', 'or refuses'] },
]

/** Runs in the page, where the art can be baked on a canvas. */
async function draw({ cast, steps, base }) {
  const load = (path) => import(`${base}src/${path}`)
  const [scene, generate, creature, drawing, pixels, palette, font, acts] = await Promise.all(
    [
      'world/scene.ts',
      'world/generate.ts',
      'art/creature.ts',
      'art/drawCreature.ts',
      'art/pixels.ts',
      'art/palette.ts',
      'art/font.ts',
      'art/acts.ts',
    ].map(load),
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

  /**
   * Collects the frames of a picture. Each drawing is stored once, however many
   * frames show it, and the styles cover every loop length asked for.
   */
  const film = () => {
    const stored = new Map()
    const loops = new Map()
    const use = (markup) => {
      if (!stored.has(markup)) stored.set(markup, `d${stored.size}`)
      return `<use href="#${stored.get(markup)}"/>`
    }
    /** Shows the frames in turn, `seconds` each, starting `offset` frames in. */
    const play = (frames, seconds, offset = 0) => {
      const length = frames.length * seconds
      loops.set(frames.length, length)
      return frames
        .map((markup, n) => {
          const delay = ((n + offset) % frames.length) * seconds - length
          const still = n === 0 ? ' still' : ''
          return `<g class="f l${frames.length}${still}" style="animation-delay:${delay.toFixed(2)}s">${use(markup)}</g>`
        })
        .join('')
    }
    const head = (extra = '') => {
      const rules = [...loops].map(
        ([count, length]) =>
          `.l${count}{animation:l${count} ${length.toFixed(2)}s step-end infinite}@keyframes l${count}{0%{visibility:visible}${(100 / count).toFixed(4)}%{visibility:hidden}}`,
      )
      return `<style>.f{visibility:hidden}${rules.join('')}${extra}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.still{visibility:visible}}</style>
<defs>${[...stored].map(([markup, id]) => `<g id="${id}">${markup}</g>`).join('')}</defs>`
    }
    return { play, head }
  }

  const idle = (look, colours, face) =>
    Array.from({ length: drawing.IDLE_FRAMES }, (_, frame) =>
      paths(drawing.creatureRuns(look, 0, 0, frame, face), colours),
    )

  /** Pixel text centred on `x`, its capitals starting at `y`. */
  const words = (text, x, y, scale, ink, colours) => {
    const left = Math.round(x - (font.textWidth(text) * scale) / 2)
    const runs = font.textRuns(text, 0, 0, ink)
    return `<g transform="translate(${left} ${y}) scale(${scale})">${paths(runs, colours)}</g>`
  }

  const banner = (mode) => {
    const colours = palette.PALETTES[mode]
    const { world, ...art } = scene.buildScene(1, mode, false)
    const sprites = [...art.sprites].sort((a, b) => a.depth - b.depth)
    const WIDTH = 440
    const HEIGHT = 165
    const origin = world.origins.market
    const level = 1
    const home = scene.point(origin.col * 8 + 36, origin.row * 8 + 36, level)
    const left = Math.round(home.x - WIDTH / 2)
    const top = Math.round(home.y - HEIGHT / 2)

    const picture = (pictures, x, y, width, height) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const paint = canvas.getContext('2d', { willReadFrequently: true })
      for (const { image, ...at } of pictures) paint.drawImage(image, at.x - x, at.y - y)
      return canvas
    }

    // Free ground inside the view where a creature would be seen whole, by voxel.
    const blocked = scene.obstacles(world)
    const free = new Map()
    for (let vx = origin.col * 8 - 40; vx < origin.col * 8 + 112; vx += 2) {
      for (let vy = origin.row * 8 - 40; vy < origin.row * 8 + 112; vy += 2) {
        const tile = world.tiles[Math.floor(vy / 8) * generate.WORLD_TILES + Math.floor(vx / 8)]
        if (!tile || tile.level !== level || ['water', 'void', 'stairs'].includes(tile.kind)) continue
        if (blocked.some((b) => Math.abs(b.x - vx) < 5 && Math.abs(b.y - vy) < 5)) continue
        const foot = scene.point(vx, vy, level)
        const x = foot.x - left - 12
        const y = foot.y - top - 22
        // The title takes the top left corner.
        if (x < 8 || x > WIDTH - 32 || y < 22 || y > HEIGHT - 30 || (x < 205 && y < 55)) continue
        const depth = vx + vy - 1
        const front = sprites.filter((sprite) => sprite.depth > depth)
        const cover = picture(front, left + x + 4, top + y + 4, 16, 20)
        const { data } = cover.getContext('2d').getImageData(0, 0, 16, 20)
        let hidden = 0
        for (let i = 3; i < data.length; i += 4) if (data[i]) hidden++
        if (hidden === 0) free.set(`${vx},${vy}`, { vx, vy, x, y, depth })
      }
    }
    const spots = [...free.values()]
    const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 2)

    // The longest clear stretch along one of the ground's axes is for strolling.
    let path = []
    for (const start of spots) {
      for (const [dx, dy] of [
        [2, 0],
        [0, 2],
      ]) {
        const run = [start]
        for (;;) {
          const last = run.at(-1)
          const next = free.get(`${last.vx + dx},${last.vy + dy}`)
          if (!next) break
          run.push(next)
        }
        const low = (stretch) => stretch.length + stretch[0].y / 20
        if (run.length > 1 && (path.length === 0 || low(run) > low(path))) path = run
      }
    }
    path = path.slice(0, 24)

    const taken = [...path]
    const room = (spot) => Math.min(...taken.map((other) => gap(spot, other)))
    const settle = (choose) => {
      const spot = choose()
      taken.push(spot)
      return spot
    }
    const furthest = (pool = spots) => pool.reduce((best, spot) => (room(spot) > room(best) ? spot : best))
    // Bubbles and snores rise from a head, so they need headroom below the title.
    const under = spots.filter((s) => s.y > 80 || (s.x >= 205 && s.y > 40))
    const middle = { x: WIDTH / 2 - 12, y: HEIGHT / 2 }
    const places = {
      claude: settle(() =>
        spots.filter((s) => room(s) > 26).reduce((best, s) => (gap(s, middle) < gap(best, middle) ? s : best)),
      ),
      mistral: settle(() => furthest(under.filter((s) => s.x > 24 && s.x < WIDTH - 48))),
    }
    // The seller stands near enough to the buyer for a coin to pass between them.
    places.qwen = settle(() => {
      const near = spots.filter((s) => gap(s, places.mistral) >= 30 && gap(s, places.mistral) <= 70)
      return near.reduce((best, s) => (room(s) > room(best) ? s : best))
    })
    places.llama = settle(() => furthest(under))
    for (const id of ['gemini', 'deepseek']) places[id] = settle(() => furthest())
    places.gpt = path[0]

    const movie = film()
    const lookOf = (id) => creature.lookFor(cast[id], id)
    const TRADE = 60
    const trading = (id) => {
      const pose = id === 'mistral' ? acts.buying : acts.selling
      return Array.from({ length: TRADE }, (_, t) => {
        // Between trades both stand and idle.
        const act = t < acts.ACT_FRAMES ? pose(t) : { lift: 0, jolt: 0, parts: [] }
        const step = Math.floor(t / 3) % drawing.IDLE_FRAMES
        const body = paths(drawing.creatureRuns(lookOf(id), 0, -act.lift, act.idle ?? step, act.face), colours)
        const extras = act.parts.map(
          (part) => `<g transform="translate(${part.x} ${part.y})">${paths(acts.effectRuns(part.effect), colours)}</g>`,
        )
        return body + extras.join('')
      })
    }

    const walk = path.at(-1)
    const stride = { x: walk.x - path[0].x, y: walk.y - path[0].y }
    const layers = []
    const order = Object.entries(places).sort(([, a], [, b]) => a.depth - b.depth)
    for (const [n, [id, spot]] of order.entries()) {
      let body
      if (id === 'mistral' || id === 'qwen') body = movie.play(trading(id), acts.FRAME_MS / 1000)
      else body = movie.play(idle(lookOf(id), colours, id === 'llama' ? 'asleep' : undefined), 0.2, n * 3)
      if (id === 'llama') {
        const naps = Array.from({ length: acts.ACT_FRAMES }, (_, t) =>
          acts
            .resting(t)
            .parts.map(
              (part) =>
                `<g transform="translate(${part.x} ${part.y})">${paths(acts.effectRuns(part.effect), colours)}</g>`,
            )
            .join(''),
        )
        body += movie.play(naps, acts.FRAME_MS / 1000)
      }
      const standing = `<g transform="translate(${spot.x} ${spot.y})">${body}</g>`
      // The stroller's path was chosen with nothing in front of it.
      if (id === 'gpt') {
        layers.push(`<g class="stroll">${standing}</g>`)
        continue
      }
      // Whatever stands nearer is drawn again over the creature.
      const front = sprites.filter((sprite) => sprite.depth > spot.depth)
      const cover = picture(front, left + spot.x - 2, top + spot.y - 8, 28, 36)
      layers.push(
        standing,
        `<image x="${spot.x - 2}" y="${spot.y - 8}" width="28" height="36" href="${cover.toDataURL()}"/>`,
      )
    }

    const tossed = Array.from({ length: TRADE }, (_, t) =>
      (t < acts.ACT_FRAMES ? acts.coin(t, places.mistral, places.qwen) : [])
        .map(
          (part) => `<g transform="translate(${part.x} ${part.y})">${paths(acts.effectRuns(part.effect), colours)}</g>`,
        )
        .join(''),
    )
    for (const [id, text] of [
      ['claude', 'Bring your own brain.'],
      ['mistral', 'Trade?'],
    ]) {
      const said = art.bubble([text])
      // The buyer's words sit clear of the coin's path.
      const aside =
        id === 'mistral' ? Math.sign(places.mistral.x - places.qwen.x || -1) * (said.image.width / 2 + 2) : 0
      const x = Math.round(Math.min(WIDTH - said.image.width - 2, Math.max(2, places[id].x + 12 + said.x + aside)))
      const y = Math.max(2, places[id].y + 1 + said.y)
      layers.push(
        `<image x="${x}" y="${y}" width="${said.image.width}" height="${said.image.height}" href="${said.image.toDataURL()}"/>`,
      )
    }

    // The coin starts under the buyer's bubble, so it is drawn after it.
    layers.push(movie.play(tossed, acts.FRAME_MS / 1000))

    // A dark rim, so that the title reads against anything.
    const rim = paths(font.textRuns('agentic-sim', 0, 0, 0x14121c), colours)
    const offsets = [
      [-0.5, 0],
      [0.5, 0],
      [0, -0.5],
      [0, 0.5],
      [-0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
      [0.5, -0.5],
      [0.5, 1],
      [0, 1],
    ]
    const title = `<g transform="translate(10 30) scale(4)">${offsets
      .map(([x, y]) => `<g transform="translate(${x} ${y})">${rim}</g>`)
      .join('')}${paths(font.textRuns('agentic-sim', 0, 0, 0xf6e7c8), colours)}</g>`

    const ground = picture([...art.ground, ...sprites], left, top, WIDTH, HEIGHT)
    const stroll = `.stroll{animation:stroll ${(path.length * 0.22).toFixed(1)}s steps(${path.length - 1}) infinite alternate}@keyframes stroll{to{transform:translate(${stride.x}px,${stride.y}px)}}`
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH * 2}" height="${HEIGHT * 2}" role="img" aria-label="agentic-sim: little creatures at the market. One says: bring your own brain." shape-rendering="crispEdges" style="image-rendering:pixelated">
${movie.head(stroll)}
<clipPath id="card"><rect width="${WIDTH}" height="${HEIGHT}" rx="6"/></clipPath>
<g clip-path="url(#card)">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${hex(colours.sky)}"/>
<image width="${WIDTH}" height="${HEIGHT}" href="${ground.toDataURL()}"/>
${layers.join('\n')}
${title}
</g>
</svg>
`
  }

  const tick = () => {
    const colours = palette.PALETTES.night
    const width = 880
    const height = 270
    const column = width / steps.length
    const movie = film()
    const drawn = steps.map(({ model, id, face, name, says }, n) => {
      const middle = column * (n + 0.5)
      const scale = 5
      // Every other step sits higher, so the four read as a path.
      const lift = n % 2 ? 0 : 12
      const x = Math.round(middle - (drawing.CREATURE_BOX.width * scale) / 2)
      // Each creature starts elsewhere in its idle, so the line doesn't move as one.
      const body = movie.play(idle(creature.lookFor(model, id), colours, face), 0.2, n * 3)
      return [
        `<g transform="translate(${x} ${14 + lift}) scale(${scale})">${body}</g>`,
        words(name, middle, 172 + lift, 4, 0xf6e7c8, colours),
        ...says.map((line, i) => words(line, middle, 218 + lift + i * 22, 2, 0xf6e7c8, colours)),
      ].join('')
    })
    const said = steps.map(({ name, says }) => `${name}, ${says.join(' ')}`).join('; ')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${said}" shape-rendering="crispEdges">
${movie.head()}
<rect width="${width}" height="${height}" rx="12" fill="${hex(colours.sky)}"/>
${drawn.join('\n')}
</svg>
`
  }

  return { 'header-day': banner('day'), 'header-night': banner('night'), tick: tick() }
}

const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const url = server.resolvedUrls.local[0]
  // A plain file: opening the app itself would call the server.
  await page.goto(`${url}tiny5-OFL.txt`)
  const drawn = await page.evaluate(draw, { cast: CAST, steps: STEPS, base: server.config.base })
  for (const [name, svg] of Object.entries(drawn)) await writeFile(new URL(`${name}.svg`, OUT), svg)
} finally {
  await browser.close()
  await server.close()
}
