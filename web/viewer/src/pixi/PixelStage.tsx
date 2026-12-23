import './setup'
import { Application, useApplication } from '@pixi/react'
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { register } from './drawing'
import { integerScale } from './integerScale'
import { useDevicePixelRatio } from './useDevicePixelRatio'
import './PixelStage.css'

export interface PixelStageProps {
  /** Render-buffer size in logical (art) pixels. */
  logicalWidth: number
  logicalHeight: number
  /** Device pixels per logical pixel. Omit to fit the largest integer scale into the parent. */
  scale?: number
  /** Clear colour of the buffer, e.g. 0x14121c. */
  background?: number
  /** Accessible description of what the canvas shows. */
  label: string
  children?: ReactNode
}

function Registered() {
  const { app, isInitialised } = useApplication()
  useLayoutEffect(() => {
    if (!isInitialised) return
    // Pixi can destroy an app before this effect is cleaned up. It has no ticker then.
    return register({ start: () => app.ticker && app.start(), stop: () => app.ticker && app.stop() })
  }, [app, isInitialised])
  return null
}

/** `Application` reads its size once, so later changes MUST resize the renderer. */
function BufferSize({ width, height }: { width: number; height: number }) {
  const { app, isInitialised } = useApplication()
  useLayoutEffect(() => {
    if (isInitialised) app.renderer.resize(width, height)
  }, [app, isInitialised, width, height])
  return null
}

/** `Application` reads its background once, so later changes MUST be set on the renderer. */
function Background({ color }: { color: number }) {
  const { app, isInitialised } = useApplication()
  useLayoutEffect(() => {
    if (isInitialised) app.renderer.background.color = color
  }, [app, isInitialised, color])
  return null
}

/**
 * The pixel-perfect canvas harness every world view renders into.
 *
 * Pixi draws into a small logical-resolution buffer (resolution 1, no
 * antialiasing, rounded positions), and the browser upscales that canvas by
 * an exact integer number of device pixels with `image-rendering: pixelated`.
 * Every art pixel therefore lands on an N×N block of identical device pixels:
 * no blending, no shimmer, at any devicePixelRatio.
 */
export function PixelStage({
  logicalWidth,
  logicalHeight,
  scale,
  background = 0x14121c,
  label,
  children,
}: PixelStageProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const dpr = useDevicePixelRatio()
  const [available, setAvailable] = useState<{ width: number; height: number }>()
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setAvailable({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  const fit = available
    ? integerScale({
        availableCssWidth: available.width,
        availableCssHeight: available.height,
        logicalWidth,
        logicalHeight,
        devicePixelRatio: dpr,
        fixedScale: scale,
      })
    : undefined

  const style = fit
    ? ({ '--stage-css-width': `${fit.cssWidth}px`, '--stage-css-height': `${fit.cssHeight}px` } as CSSProperties)
    : undefined

  return (
    <div
      ref={frameRef}
      className="pixel-stage"
      role="img"
      aria-label={label}
      data-scale={fit?.scale}
      data-ready={ready || undefined}
      style={style}
    >
      {fit && (
        <Application
          width={logicalWidth}
          height={logicalHeight}
          resolution={1}
          autoDensity={false}
          antialias={false}
          roundPixels
          background={background}
          preference="webgl"
          onInit={() => setReady(true)}
        >
          <Registered />
          <BufferSize width={logicalWidth} height={logicalHeight} />
          <Background color={background} />
          {children}
        </Application>
      )}
    </div>
  )
}
