import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDevicePixelRatio } from '../pixi/useDevicePixelRatio'
import { GeneratedWorld } from './GeneratedWorld'
import { clampZoom, MAX_ZOOM, MIN_ZOOM, startingZoom, viewAt } from './zoom'

/** Wheel travel for one zoom step. Trackpads send many small movements. */
const WHEEL_STEP = 100

const BUTTON = { width: 32, height: 32, border: 0, background: '#14121c', color: '#f6e7c8', font: 'inherit' } as const

/** The island filling its parent, with drag to pan and whole-number zoom. */
export function WorldViewer({ seed }: { seed: number }) {
  const frame = useRef<HTMLDivElement>(null)
  const dpr = useDevicePixelRatio()
  const [size, setSize] = useState<{ width: number; height: number }>()
  const [chosen, setChosen] = useState<number>()
  const zoom = chosen ?? (size ? startingZoom(size.height, dpr) : MIN_ZOOM)

  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const current = useRef(zoom)
  current.current = zoom

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const step = (by: number) => setChosen(clampZoom(current.current + by))
    let travel = 0
    const onWheel = (event: WheelEvent) => {
      // Otherwise a pinch zooms the page and blurs the art.
      event.preventDefault()
      travel += event.deltaY
      if (Math.abs(travel) < WHEEL_STEP) return
      step(travel < 0 ? 1 : -1)
      travel = 0
    }
    const onKey = (event: KeyboardEvent) => {
      // The browser's own zoom shortcuts MUST keep working.
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === '+' || event.key === '=') step(1)
      if (event.key === '-') step(-1)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    return () => {
      element.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div ref={frame} style={{ height: '100%', overflow: 'hidden', position: 'relative' }}>
      {size && (
        <GeneratedWorld
          seed={seed}
          mode="day"
          animate={false}
          demo={false}
          scale={zoom}
          view={viewAt(size, dpr, zoom)}
        />
      )}
      <div style={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', gap: 4 }}>
        <button
          type="button"
          aria-label="Zoom out"
          style={BUTTON}
          disabled={zoom <= MIN_ZOOM}
          onClick={() => setChosen(clampZoom(zoom - 1))}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          style={BUTTON}
          disabled={zoom >= MAX_ZOOM}
          onClick={() => setChosen(clampZoom(zoom + 1))}
        >
          +
        </button>
      </div>
    </div>
  )
}
