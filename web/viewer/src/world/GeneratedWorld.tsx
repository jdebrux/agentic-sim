import { Texture } from 'pixi.js'
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { PALETTES } from '../art/palette'
import { useStep } from '../art/useStep'
import { PixelStage } from '../pixi/PixelStage'
import { LANDMARK_LEVEL, type Landmark } from './generate'
import { buildScene, type Mode, type Picture, point, type Scene } from './scene'

export const VIEW = { width: 640, height: 360 } as const
const STRIDE = 40

/**
 * The scene and one texture per baked image, shared by every sprite that shows
 * it. Textures MUST be destroyed with their scene to free GPU memory.
 */
function useScene(seed: number, mode: Mode) {
  const baked = useMemo(() => {
    const textures = new Map<HTMLCanvasElement, Texture>()
    const draw = (key: string, { image, x, y }: Picture, zIndex: number) => {
      const texture = textures.get(image) ?? Texture.from(image, true)
      textures.set(image, texture)
      return <pixiSprite key={key} texture={texture} x={x} y={y} zIndex={zIndex} />
    }
    const scene = buildScene(seed, mode)
    // Built once, so that a walking step only re-renders the walkers.
    const ground = scene.ground.map((picture, i) => draw(`g${i}`, picture, i))
    const standing = scene.sprites.map((item, i) => draw(`s${i}`, item, item.depth))
    return { scene, textures, draw, ground, standing }
  }, [seed, mode])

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

function startingCamera({ world }: Scene, focus: Landmark['id']) {
  const { col, row } = world.origins[focus]
  const middle = point(col * 8 + HALF[focus], row * 8 + HALF[focus], LANDMARK_LEVEL[focus])
  return { x: middle.x - VIEW.width / 2, y: middle.y - VIEW.height / 2 }
}

const clamp = (value: number, max: number) => Math.round(Math.max(0, Math.min(max, value)))

interface Props {
  seed: number
  mode: Mode
  animate: boolean
  /** The landmark in view before the map is first moved. */
  focus?: Landmark['id']
}

export function GeneratedWorld({ seed, mode, animate, focus = 'plaza' }: Props) {
  const { scene, draw, ground, standing } = useScene(seed, mode)
  const step = useStep(animate, 50)
  const [moved, setMoved] = useState<{ x: number; y: number }>()
  const camera = moved ?? startingCamera(scene, focus)
  const drag = useRef<{ x: number; y: number }>(null)

  const pan = (dx: number, dy: number) =>
    setMoved({ x: clamp(camera.x + dx, scene.width - VIEW.width), y: clamp(camera.y + dy, scene.height - VIEW.height) })

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = drag.current
    const canvas = event.currentTarget.querySelector('canvas')
    if (!last || !canvas) return
    const artPerCss = VIEW.width / canvas.getBoundingClientRect().width
    const dx = Math.round((last.x - event.clientX) * artPerCss)
    const dy = Math.round((last.y - event.clientY) * artPerCss)
    if (dx === 0 && dy === 0) return
    drag.current = { x: event.clientX, y: event.clientY }
    pan(dx, dy)
  }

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
        logicalWidth={VIEW.width}
        logicalHeight={VIEW.height}
        background={PALETTES[mode].sky}
        label={`Generated world, seed ${seed}, ${mode}`}
      >
        <pixiContainer x={-camera.x} y={-camera.y}>
          <pixiContainer>{ground}</pixiContainer>
          <pixiContainer sortableChildren>
            {standing}
            {scene.walkers(step).map((walker, i) => draw(`w${i}`, walker, walker.depth))}
          </pixiContainer>
        </pixiContainer>
      </PixelStage>
      <output
        style={{ position: 'absolute', left: 8, top: 8, padding: '4px 8px', background: '#14121c', color: '#f6e7c8' }}
      >
        seed {seed} · generate {generate.toFixed(0)} ms · bake {bake.toFixed(0)} ms ·{' '}
        {scene.ground.length + scene.sprites.length} sprites
      </output>
    </div>
  )
}
