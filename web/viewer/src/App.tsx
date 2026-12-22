import { WorldViewer } from './world/WorldViewer'

/** `?run=` picks the run to watch, and `?seed=` another island. */
const query = new URLSearchParams(window.location.search)
const seed = Number(query.get('seed')) || 1
const run = query.get('run') ?? undefined

export function App() {
  return (
    <main style={{ height: '100%' }}>
      <WorldViewer seed={seed} run={run} />
    </main>
  )
}
