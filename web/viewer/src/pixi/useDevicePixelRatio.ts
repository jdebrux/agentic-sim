import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  // A resolution media query only fires when DPR moves away from its current
  // value, so re-arm it with the new value after every change.
  let query: MediaQueryList | undefined
  const arm = () => {
    query?.removeEventListener('change', handle)
    query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    query.addEventListener('change', handle)
  }
  const handle = () => {
    arm()
    onChange()
  }
  arm()
  return () => query?.removeEventListener('change', handle)
}

/** Tracks window.devicePixelRatio, including browser zoom and moving between monitors. */
export function useDevicePixelRatio(): number {
  return useSyncExternalStore(
    subscribe,
    () => window.devicePixelRatio,
    () => 1,
  )
}
