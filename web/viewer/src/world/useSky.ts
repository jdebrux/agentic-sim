import { useState, useSyncExternalStore } from 'react'
import type { Mode } from './scene'

/** What the viewer asked for. Auto follows the device's colour scheme. */
export type Sky = 'auto' | Mode

const SKIES: readonly Sky[] = ['auto', 'day', 'night']
const KEY = 'agentic-sim.sky'
const DARK = '(prefers-color-scheme: dark)'

function watch(changed: () => void) {
  const query = window.matchMedia(DARK)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/** Storage MAY be blocked, and then the choice lasts until a reload. */
function stored(): Sky {
  try {
    return SKIES.find((sky) => sky === window.localStorage.getItem(KEY)) ?? 'auto'
  } catch {
    return 'auto'
  }
}

/** The chosen sky, the mode to draw and a step to the next choice. */
export function useSky(first?: Sky) {
  const [sky, setSky] = useState(() => first ?? stored())
  const dark = useSyncExternalStore(watch, () => window.matchMedia(DARK).matches)
  const mode: Mode = sky !== 'auto' ? sky : dark ? 'night' : 'day'
  const next = () => {
    const chosen = SKIES[(SKIES.indexOf(sky) + 1) % SKIES.length] ?? 'auto'
    setSky(chosen)
    try {
      window.localStorage.setItem(KEY, chosen)
    } catch {}
  }
  return { sky, mode, next }
}
