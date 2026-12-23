import type { RunSummary } from '../api/runs'

const PANEL = {
  position: 'absolute',
  left: 8,
  bottom: 8,
  padding: '4px 8px',
  background: '#14121c',
  color: '#f6e7c8',
} as const

/** Run IDs are the server's local start time, e.g. 20261223T200445.330534000. */
export function startedAt(id: string): string {
  const parts = /^\d{8}T(\d\d)(\d\d)(\d\d)/.exec(id)
  return parts ? `${parts[1]}:${parts[2]}:${parts[3]}` : id
}

interface Props {
  /** Undefined until the list has loaded. */
  runs: readonly RunSummary[] | undefined
  selected: string | undefined
  onChoose: (id: string | undefined) => void
}

/** Chooses which run to watch, newest first. */
export function RunPicker({ runs, selected, onChoose }: Props) {
  const listed = [...(runs ?? [])].sort((a, b) => b.id.localeCompare(a.id))
  const none = runs && runs.length === 0 ? 'No runs yet' : 'Choose a run'
  return (
    <div style={PANEL}>
      <label>
        Run{' '}
        <select
          value={selected ?? ''}
          onChange={(event) => onChoose(event.target.value || undefined)}
          style={{ font: 'inherit', background: '#14121c', color: '#f6e7c8' }}
        >
          <option value="">{none}</option>
          {/* A run named in the address stays selected even if the server has forgotten it. */}
          {selected && !listed.some((run) => run.id === selected) && <option value={selected}>{selected}</option>}
          {listed.map((run) => (
            <option key={run.id} value={run.id}>
              {startedAt(run.id)} · {run.status} · tick {run.ticks}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
