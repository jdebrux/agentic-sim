import { WorldViewer } from './world/WorldViewer'

/** `?seed=` picks another island. */
const seed = Number(new URLSearchParams(window.location.search).get('seed')) || 1

export function App() {
  return (
    <main style={{ height: '100%' }}>
      <WorldViewer seed={seed} />
    </main>
  )
}
