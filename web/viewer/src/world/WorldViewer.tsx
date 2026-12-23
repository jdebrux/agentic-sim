import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { ListRuns } from '../api/runs'
import { createRunStore } from '../api/store'
import { type Connect, watchRun } from '../api/watchRun'
import { useDevicePixelRatio } from '../pixi/useDevicePixelRatio'
import { ActivityPanel } from './ActivityPanel'
import { actsOf } from './acts'
import { placeAgents } from './agents'
import { GeneratedWorld } from './GeneratedWorld'
import { RunPicker } from './RunPicker'
import { RunStatus } from './RunStatus'
import { saidLately } from './speech'
import { useRuns } from './useRuns'
import { type Sky, useSky } from './useSky'
import { clampZoom, MAX_ZOOM, MIN_ZOOM, startingZoom, viewAt } from './zoom'

/** Wheel travel for one zoom step. Trackpads send many small movements. */
const WHEEL_STEP = 100
/** Narrower than this, the panel starts closed so the island has room. */
const ROOMY = 800

const SKY_NAMES: Record<Sky, string> = { auto: 'Auto', day: 'Day', night: 'Night' }

const BUTTON = { width: 32, height: 32, border: 0, background: '#14121c', color: '#f6e7c8', font: 'inherit' } as const

interface Props {
  seed: number
  /** ID of the run to watch at first. Without one the island is empty. */
  run?: string | undefined
  /** Opens the event stream. Stories and tests replace it. */
  connect?: Connect | undefined
  /** Lists the server's runs. Stories and tests replace it. */
  listRuns?: ListRuns | undefined
  /** The sky to start with. Without one, the last choice is used. */
  sky?: Sky | undefined
}

/** The island filling its parent, with drag to pan and whole-number zoom. */
export function WorldViewer({ seed, run: first, connect, listRuns, sky: firstSky }: Props) {
  const { sky, mode, next: nextSky } = useSky(firstSky)
  const [run, setRun] = useState(first)
  const runs = useRuns(listRuns)
  const [open, setOpen] = useState(() => window.innerWidth >= ROOMY)
  const [selected, setSelected] = useState<string>()
  // The address keeps naming the run, so that a reload or a shared link opens it.
  const choose = (id: string | undefined) => {
    setRun(id)
    setSelected(undefined)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('run', id)
    else url.searchParams.delete('run')
    window.history.replaceState(null, '', url)
  }
  const store = useMemo(() => createRunStore(), [])
  const log = useStore(store, (state) => state.log)
  const connection = useStore(store, (state) => state.connection)
  const agents = useMemo(() => placeAgents(log), [log])
  const said = useMemo(() => saidLately(log), [log])
  const acts = useMemo(() => actsOf(log), [log])

  useEffect(() => {
    if (run) return watchRun(store, run, connect)
  }, [store, run, connect])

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

  const select = (id: string) => {
    setSelected(id)
    setOpen(true)
  }

  return (
    <div style={{ height: '100%', display: 'flex' }}>
      <div ref={frame} style={{ flex: 1, minWidth: 0, overflow: 'hidden', position: 'relative' }}>
        {size && (
          <GeneratedWorld
            // Another run's creatures MUST NOT inherit this one's walks and bubbles.
            key={run ?? ''}
            seed={seed}
            mode={mode}
            animate
            demo={false}
            agents={agents}
            said={said}
            acts={acts}
            scale={zoom}
            selected={selected}
            onSelect={select}
            view={viewAt(size, dpr, zoom)}
          />
        )}
        {run && (
          <RunStatus
            connection={connection}
            tick={log.snapshots.at(-1)?.tick}
            agents={agents}
            said={said}
            acts={acts}
          />
        )}
        <RunPicker runs={runs} selected={run} onChoose={choose} />
        {run && !open && (
          <button
            type="button"
            style={{ ...BUTTON, position: 'absolute', right: 0, top: 8, width: 'auto', padding: '0 8px' }}
            onClick={() => setOpen(true)}
          >
            « Activity
          </button>
        )}
        <div style={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', gap: 4 }}>
          <button
            type="button"
            style={{ ...BUTTON, width: 'auto', padding: '0 8px', marginRight: 4 }}
            onClick={nextSky}
          >
            Sky: {SKY_NAMES[sky]}
          </button>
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
      {run && open && (
        <ActivityPanel log={log} selected={selected} onSelect={setSelected} onCollapse={() => setOpen(false)} />
      )}
    </div>
  )
}
