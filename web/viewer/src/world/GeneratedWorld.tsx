import { Texture } from 'pixi.js'
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { buying, coin, failing, type Part, type Pose, resting, STILL_FRAME, selling } from '../art/acts'
import { CREATURE_BOX } from '../art/drawCreature'
import { textWidth, useFont } from '../art/font'
import { PALETTES } from '../art/palette'
import { useStep } from '../art/useStep'
import { PixelStage } from '../pixi/PixelStage'
import { type Act, createActing, type Playing } from './acts'
import type { Placed } from './agents'
import { LANDMARK_LEVEL, type Landmark } from './generate'
import { buildScene, type Mode, type Picture, point, type Scene } from './scene'
import { createSpeech, type Said, wrap } from './speech'
import { spotAt } from './spots'
import { keptInside, stack } from './stack'
import { useClock } from './useClock'
import { levelAt } from './walk'
import { createWalks } from './walks'

export const VIEW = { width: 640, height: 360 } as const
const STRIDE = 40
const NOBODY: readonly Placed[] = []
const SILENCE: readonly Said[] = []
const IDLE: ReadonlyMap<string, Act> = new Map()
const POSES: Record<Playing['kind'], (t: number) => Pose> = {
  rest: resting,
  buy: buying,
  sell: selling,
  failed: failing,
}
/** Longer names are cut short, so that neighbours' plates stay apart. */
const NAME_LENGTH = 12
/** From the top of a creature's box down to where it stands. */
const FOOT = 22
const BUBBLE_WIDTH = 120
const BUBBLE_LINES = 4
/** Bubbles kept baked. Past this, the longest unused is freed. */
const KEPT = 128

interface Label {
  key: string
  image: HTMLCanvasElement
  x: number
  y: number
  depth: number
}

const stacked = (labels: readonly Label[], towards: 'up' | 'down'): Label[] => {
  const tops = stack(
    labels.map(({ image, x, y }) => ({ x, y, width: image.width, height: image.height })),
    towards,
  )
  return labels.map((label, i) => ({ ...label, y: tops[i] ?? label.y }))
}

/**
 * The scene and one texture per baked image, shared by every sprite that shows
 * it. Textures MUST be destroyed with their scene to free GPU memory.
 */
function useScene(seed: number, mode: Mode, residents: boolean) {
  const baked = useMemo(() => {
    const textures = new Map<HTMLCanvasElement, Texture>()
    const draw = (key: string, { image, x, y }: Picture, zIndex: number) => {
      const texture = textures.get(image) ?? Texture.from(image, true)
      textures.set(image, texture)
      return <pixiSprite key={key} texture={texture} x={x} y={y} zIndex={zIndex} />
    }
    const scene = buildScene(seed, mode, residents)
    // Built once, so that a walking step only re-renders the walkers.
    const ground = scene.ground.map((picture, i) => draw(`g${i}`, picture, i))
    const standing = scene.sprites.map((item, i) => draw(`s${i}`, item, item.depth))
    const bubbles = new Map<string, Picture>()
    const bubble = (text: string) => {
      const picture = bubbles.get(text) ?? scene.bubble(wrap(text, BUBBLE_WIDTH, textWidth, BUBBLE_LINES))
      bubbles.delete(text)
      bubbles.set(text, picture)
      const [oldest] = bubbles
      if (oldest && bubbles.size > KEPT) {
        bubbles.delete(oldest[0])
        textures.get(oldest[1].image)?.destroy(true)
        textures.delete(oldest[1].image)
      }
      return picture
    }
    return { scene, textures, draw, ground, standing, bubble, used: true }
  }, [seed, mode, residents])

  useEffect(() => {
    baked.used = true
    return () => {
      baked.used = false
      // Pixi swaps its sprites after React has run this, so textures MUST outlive it.
      // Strict Mode runs this and then uses the same scene again.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (baked.used) return
          for (const texture of baked.textures.values()) texture.destroy(true)
          baked.textures.clear()
        }),
      )
    }
  }, [baked])
  return baked
}

/** Half of each landmark's size, in voxels. */
const HALF = { market: 44, plaza: 32, park: 44 } as const

function focusPoint({ world }: Scene, focus: Landmark['id']) {
  const { col, row } = world.origins[focus]
  return point(col * 8 + HALF[focus], row * 8 + HALF[focus], LANDMARK_LEVEL[focus])
}

/** Keeps the view over the scene, or centres a scene smaller than the view. */
const within = (centre: number, view: number, size: number) =>
  view >= size ? size / 2 : Math.max(view / 2, Math.min(size - view / 2, centre))

interface Props {
  seed: number
  mode: Mode
  animate: boolean
  /** The landmark in view before the map is first moved. */
  focus?: Landmark['id']
  /** Size of the view in art pixels. */
  view?: { width: number; height: number }
  /** Device pixels per art pixel. Omit to fit the view to its parent. */
  scale?: number
  /** Shows sample creatures and build timings. */
  demo?: boolean
  /** A run's agents, standing where it says they are. */
  agents?: readonly Placed[]
  /** What they are saying. Each message shows for a few seconds, and keeps its speaker there at first. */
  said?: readonly Said[]
  /** What agents are doing, by ID. Each is acted out. */
  acts?: ReadonlyMap<string, Act>
  /** The agent being looked at, whose name stands out. */
  selected?: string | undefined
  /** Called when a creature is clicked, not dragged. */
  onSelect?: (id: string) => void
}

export function GeneratedWorld({
  seed,
  mode,
  animate,
  focus = 'plaza',
  view = VIEW,
  scale,
  demo = true,
  agents = NOBODY,
  said = SILENCE,
  acts = IDLE,
  selected,
  onSelect,
}: Props) {
  const { scene, draw, ground, standing, bubble } = useScene(seed, mode, demo)
  const lettered = useFont()
  const step = useStep(animate && demo, 50)
  const living = animate && agents.length > 0
  const now = useClock(living)
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  // Day and night share their routes. A change of sky MUST NOT restart walks.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the seed decides the routes
  const walks = useMemo(() => createWalks(scene.route, still), [seed, still])
  const acting = useMemo(() => createActing(), [])
  const speech = useMemo(() => createSpeech(), [])
  // The camera is the middle of the view, so that zooming keeps it in place.
  const [moved, setMoved] = useState<{ x: number; y: number }>()
  const wanted = moved ?? focusPoint(scene, focus)
  const centre = { x: within(wanted.x, view.width, scene.width), y: within(wanted.y, view.height, scene.height) }
  const camera = { x: Math.round(centre.x - view.width / 2), y: Math.round(centre.y - view.height / 2) }
  const drag = useRef<{ x: number; y: number }>(null)
  const dragged = useRef(false)

  const pan = (dx: number, dy: number) =>
    setMoved({
      x: within(centre.x + dx, view.width, scene.width),
      y: within(centre.y + dy, view.height, scene.height),
    })

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = drag.current
    const canvas = event.currentTarget.querySelector('canvas')
    if (!last || !canvas) return
    const artPerCss = view.width / canvas.getBoundingClientRect().width
    const dx = Math.round((last.x - event.clientX) * artPerCss)
    const dy = Math.round((last.y - event.clientY) * artPerCss)
    if (dx === 0 && dy === 0) return
    drag.current = { x: event.clientX, y: event.clientY }
    dragged.current = true
    pan(dx, dy)
  }

  /** The creature under the pointer, the nearest one if several. */
  const creatureAt = (event: PointerEvent<HTMLDivElement>) => {
    const canvas = event.currentTarget.querySelector('canvas')
    if (!canvas) return
    const bounds = canvas.getBoundingClientRect()
    const artPerCss = view.width / bounds.width
    const x = (event.clientX - bounds.left) * artPerCss + camera.x
    const y = (event.clientY - bounds.top) * artPerCss + camera.y
    const under = [...boxes].filter(
      ([, box]) => x >= box.x && x < box.x + CREATURE_BOX.width && y >= box.y && y < box.y + CREATURE_BOX.height,
    )
    return under.sort(([, a], [, b]) => b.y - a.y)[0]?.[0]
  }

  const idle = living ? Math.floor(now / 50) : 0
  // Zoomed all the way out, text would cover the island.
  const labelled = lettered && (scale === undefined || scale >= 2)
  const speaking = speech.hear(said, now)
  const playing = acting(acts, now)
  // Where each creature's box is, for what passes between two of them.
  const boxes = new Map<string, { x: number; y: number }>()
  const tosses: { from: string; to: string; t: number }[] = []
  const effects: Label[] = []
  const fly = (key: string, { effect, x, y }: Part, depth: number) => {
    const picture = scene.effect(effect)
    effects.push({ key, image: picture.image, x: x + picture.x, y: y + picture.y, depth })
  }
  const names: Label[] = []
  const bubbles: Label[] = []
  const standingAgents = agents.flatMap(({ id, name, model, landmark, place, sign }, i) => {
    const origin = scene.world.origins[landmark]
    const [dx, dy] = spotAt(landmark, place)
    let to = { x: origin.col * 8 + dx, y: origin.row * 8 + dy }
    const goal = walks.goal(id)
    if (goal && (goal.x !== to.x || goal.y !== to.y)) {
      if (speech.holds(id, now)) to = goal
      else speech.drop(id)
    }
    const at = walks(id, to, now)
    const level = levelAt(scene.world, at)
    let act = playing.get(id)
    // A creature on its way somewhere doesn't sleep.
    if (act?.kind === 'rest' && walks.walking(id, now)) act = undefined
    const t = still ? STILL_FRAME : (act?.t ?? 0)
    const pose = act && POSES[act.kind](t)
    // Offset each creature's idle so a crowd doesn't move as one. An act sets its own, three steps to a frame.
    const step = pose?.idle === undefined ? idle + i * 7 : pose.idle * 3
    const creature = scene.creature(model, id, at.x, at.y, level, step, pose?.face)
    const lifted = { ...creature, x: creature.x + (pose?.jolt ?? 0), y: creature.y - (pose?.lift ?? 0) }
    const drawn = [draw(`a${id}`, lifted, creature.depth)]
    const ground = point(at.x, at.y, level)
    const box = { x: ground.x - CREATURE_BOX.width / 2, y: ground.y - FOOT }
    boxes.set(id, box)
    if (act?.partner) tosses.push({ from: id, to: act.partner, t })
    if (sign && lettered) {
      const board = scene.sign(sign, at.x, at.y, level)
      drawn.push(draw(`l${id}`, board, board.depth))
    }
    if (!labelled) return drawn

    const foot = point(at.x, at.y, level)
    const hang = (key: string, { image, x, y }: Picture, above: number, depth: number): Label => ({
      key,
      image,
      x: foot.x + x,
      y: foot.y - above + y,
      depth,
    })
    const label = name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 2)}..` : name
    names.push(hang(`n${id}`, scene.nameplate(label, id === selected), -3, 10_001))
    const message = speech.of(id)
    // The newest is drawn on top. A location sign is already overhead.
    // What is said takes the place of what flies about.
    if (pose && !message) {
      for (const [n, part] of pose.parts.entries()) {
        fly(`e${id} ${n}`, { ...part, x: box.x + part.x, y: box.y - pose.lift + part.y }, 15_000)
      }
    }
    if (message) {
      const said = hang(`b${id}`, bubble(message.text), sign ? 39 : 24, 20_000 + speaking.indexOf(message))
      // A speaker in view is read in full. One out of view takes the bubble along.
      const inView = foot.x >= camera.x && foot.x < camera.x + view.width
      bubbles.push(inView ? { ...said, x: keptInside(said.x, said.image.width, camera.x, view.width) } : said)
    }
    return drawn
  })
  for (const { from, to, t } of tosses) {
    const [buyer, seller] = [boxes.get(from), boxes.get(to)]
    if (!buyer || !seller || !labelled) continue
    for (const part of coin(t, buyer, seller)) fly(`c${from}`, part, 16_000)
  }
  // The newest bubble stays by its speaker, and older ones make way above it.
  const labels = [
    ...stacked(names, 'down'),
    ...stacked(
      bubbles.sort((a, b) => b.depth - a.depth),
      'up',
    ),
    ...effects,
  ].map(({ key, depth, ...picture }) => draw(key, picture, depth))

  const { generate, bake } = scene.timings
  return (
    <div
      role="application"
      aria-label="World map. Drag or use the arrow keys to move."
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the map is panned from the keyboard
      tabIndex={0}
      style={{ height: '100vh', position: 'relative', cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, y: event.clientY }
        dragged.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => {
        drag.current = null
        const id = dragged.current ? undefined : creatureAt(event)
        if (id !== undefined) onSelect?.(id)
      }}
      onKeyDown={(event) => {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
        if (!by) return
        event.preventDefault()
        pan((by[0] ?? 0) * STRIDE, (by[1] ?? 0) * STRIDE)
      }}
    >
      <PixelStage
        logicalWidth={view.width}
        logicalHeight={view.height}
        {...(scale === undefined ? {} : { scale })}
        background={PALETTES[mode].sky}
        label={`Generated world, seed ${seed}, ${mode}`}
      >
        <pixiContainer x={-camera.x} y={-camera.y}>
          <pixiContainer>{ground}</pixiContainer>
          <pixiContainer sortableChildren>
            {standing}
            {demo && scene.walkers(step).map((walker, i) => draw(`w${i}`, walker, walker.depth))}
            {standingAgents}
            {labels}
          </pixiContainer>
        </pixiContainer>
      </PixelStage>
      {demo && (
        <output
          style={{ position: 'absolute', left: 8, top: 8, padding: '4px 8px', background: '#14121c', color: '#f6e7c8' }}
        >
          seed {seed} · generate {generate.toFixed(0)} ms · bake {bake.toFixed(0)} ms ·{' '}
          {scene.ground.length + scene.sprites.length} sprites
        </output>
      )}
    </div>
  )
}
