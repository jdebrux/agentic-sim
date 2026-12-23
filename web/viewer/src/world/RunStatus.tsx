import type { Connection } from '../api/store'
import type { Act } from './acts'
import type { Placed } from './agents'
import type { Said } from './speech'

const PANEL = {
  position: 'absolute',
  left: 8,
  top: 8,
  padding: '4px 8px',
  background: '#14121c',
  color: '#f6e7c8',
} as const
/** Read by screen readers only: the canvas itself says nothing about who is where. */
const HIDDEN = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' } as const

interface Props {
  connection: Connection
  tick: number | undefined
  agents: readonly Placed[]
  said?: readonly Said[]
  acts?: ReadonlyMap<string, Act>
}

const DOING: Record<Act['kind'], string> = {
  rest: 'is resting',
  buy: 'paid for a trade',
  sell: 'was paid in a trade',
  failed: 'failed at something',
}

export function RunStatus({ connection, tick, agents, said = [], acts = new Map() }: Props) {
  const names = new Map(agents.map((agent) => [agent.id, agent.name]))
  const at = tick === undefined ? '' : ` · tick ${tick}`
  const offline = agents.filter((agent) => !agent.connected).length
  const words: Record<Connection, string> = {
    idle: 'Waiting',
    connecting: 'Connecting…',
    open: `Live${at}`,
    ended: `Run ended${at}`,
    failed: 'Run not found, or the stream was lost',
  }
  return (
    <div style={PANEL}>
      <output>
        {words[connection]}
        {offline > 0 && ` · ${offline} not connected`}
      </output>
      <ul style={HIDDEN} aria-label="Agents">
        {agents.map((agent) => (
          <li key={agent.id}>
            {agent.name} is at {agent.location}
          </li>
        ))}
      </ul>
      <ul style={HIDDEN} aria-label="Activity">
        {[...acts].map(([id, act]) => (
          <li key={id}>
            {names.get(id) ?? id} {DOING[act.kind]}
          </li>
        ))}
      </ul>
      <ul style={HIDDEN} aria-label="Messages" aria-live="polite">
        {said.map(({ seq, actorId, text }) => (
          <li key={seq}>
            {names.get(actorId) ?? actorId} says: {text}
          </li>
        ))}
      </ul>
    </div>
  )
}
