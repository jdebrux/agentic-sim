import { Texture } from 'pixi.js'
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useFont } from '../art/font'
import { PALETTES } from '../art/palette'
import { useStep } from '../art/useStep'
import { PixelStage } from '../pixi/PixelStage'
import type { Placed } from './agents'
import { LANDMARK_LEVEL, type Landmark } from './generate'
import { buildScene, type Mode, type Picture, point, type Scene } from './scene'
import { spotAt } from './spots'
import { useClock } from './useClock'
import { levelAt } from './walk'
import { createWalks } from './walks'

export const VIEW = { width: 640, height: 360 } as const
const STRIDE = 40
const NOBODY: readonly Placed[] = []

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
    return { scene, textures, draw, ground, standing }
  }, [seed, mode, residents])

  useEffect(
    () => () => {
      for (const texture of baked.textures.values()) texture.destroy(true)
      baked.textures.clear()
    },
    [baked],
  )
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
}: Props) {
  const { scene, draw, ground, standing } = useScene(seed, mode, demo)
  const lettered = useFont()
  const step = useStep(animate && demo, 50)
  const living = animate && agents.length > 0
  const now = useClock(living)
  const walks = useMemo(
    () => createWalks(scene.route, window.matchMedia('(prefers-reduced-motion: reduce)').matches),
    [scene],
  )
  // The camera is the middle of the view, so that zooming keeps it in place.
  const [moved, setMoved] = useState<{ x: number; y: number }>()
  const wanted = moved ?? focusPoint(scene, focus)
  const centre = { x: within(wanted.x, view.width, scene.width), y: within(wanted.y, view.height, scene.height) }
  const camera = { x: Math.round(centre.x - view.width / 2), y: Math.round(centre.y - view.height / 2) }
  const drag = useRef<{ x: number; y: number }>(null)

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
    pan(dx, dy)
  }

  const idle = living ? Math.floor(now / 50) : 0
  const standingAgents = agents.flatMap(({ id, model, landmark, place, sign }, i) => {
    const origin = scene.world.origins[landmark]
    const [dx, dy] = spotAt(landmark, place)
    const at = walks(id, { x: origin.col * 8 + dx, y: origin.row * 8 + dy }, now)
    const level = levelAt(scene.world, at)
    // Offset each creature's idle so a crowd doesn't move as one.
    const creature = scene.creature(model, id, at.x, at.y, level, idle + i * 7)
    const drawn = [draw(`a${id}`, creature, creature.depth)]
    if (!sign || !lettered) return drawn
    const label = scene.sign(sign, at.x, at.y, level)
    return [...drawn, draw(`l${id}`, label, label.depth)]
  })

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
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        drag.current = null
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
