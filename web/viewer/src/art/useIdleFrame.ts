import { useEffect, useState } from 'react'
import { IDLE_FRAMES } from './drawCreature'

const FRAME_MS = 180

/** Steps through the idle cycle, holding still for people who prefer reduced motion. */
export function useIdleFrame(animate: boolean): number {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setFrame((f) => (f + 1) % IDLE_FRAMES), FRAME_MS)
    return () => clearInterval(timer)
  }, [animate])
  return frame
}
