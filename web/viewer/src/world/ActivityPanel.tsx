/** What has happened in a run, in full, and everything known about one agent. */
import type { CSSProperties } from 'react'
import type { RunLog } from '../api/runLog'
import { feedOf, namesOf } from './feed'

export const PANEL_WIDTH = 320

const PANEL: CSSProperties = {
  width: PANEL_WIDTH,
  flex: 'none',
  display: 'flex',
  flexDirection: 'column',
  background: '#14121c',
  color: '#f6e7c8',
  overflowWrap: 'anywhere',
}
const DIVIDER = '1px solid #3a3050'
const QUIET = { color: '#b7a9a8' }

const chip = (pressed: boolean): CSSProperties => ({
  font: 'inherit',
  padding: '2px 8px',
  border: DIVIDER,
  background: pressed ? '#f6e7c8' : 'transparent',
  color: pressed ? '#14121c' : '#f6e7c8',
})

interface Props {
  log: RunLog
  /** The agent being looked at, by ID. Without one, everyone is shown. */
  selected: string | undefined
  onSelect: (id: string | undefined) => void
  onCollapse: () => void
}

export function ActivityPanel({ log, selected, onSelect, onCollapse }: Props) {
  const names = namesOf(log)
  const profile = log.info?.agents.find((agent) => agent.id === selected)
  const state = log.snapshots.at(-1)?.agents.find((agent) => agent.id === selected) ?? profile
  const entries = feedOf(log, profile?.id)

  const facts: [string, string][] =
    profile && state
      ? [
          ['Model', profile.model || 'not given'],
          ['Location', names.place(state.location)],
          ['Energy', `${state.energy}`],
          ['Credits', `${state.credits}`],
          ['Traits', `friendliness ${profile.traits.friendliness}, curiosity ${profile.traits.curiosity}`],
          ['Goals', profile.goals.join(', ') || 'none'],
          ...(profile.connected ? [] : [['Connection', 'never connected, so it does not act'] as [string, string]]),
        ]
      : []

  return (
    <aside style={PANEL} aria-label="Activity">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 8px 0' }}>
        <strong>Activity</strong>
        <button type="button" style={chip(false)} aria-label="Collapse activity" onClick={onCollapse}>
          »
        </button>
      </header>
      <fieldset style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: 0, padding: 8, border: 0 }}>
        <legend style={{ position: 'absolute', clipPath: 'inset(50%)' }}>Show</legend>
        <button type="button" style={chip(!profile)} aria-pressed={!profile} onClick={() => onSelect(undefined)}>
          Everyone
        </button>
        {(log.info?.agents ?? []).map((agent) => (
          <button
            key={agent.id}
            type="button"
            style={chip(agent.id === profile?.id)}
            aria-pressed={agent.id === profile?.id}
            onClick={() => onSelect(agent.id)}
          >
            {agent.name || agent.id}
          </button>
        ))}
      </fieldset>
      {facts.length > 0 && (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr',
            gap: '0 8px',
            margin: 0,
            padding: 8,
            borderTop: DIVIDER,
          }}
        >
          {facts.map(([term, value]) => (
            <div key={term} style={{ display: 'contents' }}>
              <dt style={QUIET}>{term}</dt>
              <dd style={{ margin: 0 }}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be reachable by keyboard */}
      <section tabIndex={0} aria-label="History" style={{ flex: 1, overflowY: 'auto', borderTop: DIVIDER }}>
        {entries.length === 0 && <p style={{ ...QUIET, padding: '0 8px' }}>Nothing has happened yet.</p>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {entries.map((entry) => (
            <li key={entry.seq} style={{ padding: '4px 8px', borderBottom: DIVIDER }}>
              <span style={QUIET}>{entry.tick} </span>
              {entry.text}
              {entry.message && <div>“{entry.message}”</div>}
              {entry.error && <div style={{ color: '#f2a9b8' }}>Failed: {entry.error}</div>}
              {/* Reasons would swamp everyone's feed, so they come with looking at one agent. */}
              {profile && entry.reason && <div style={QUIET}>Why: {entry.reason}</div>}
            </li>
          ))}
        </ol>
      </section>
    </aside>
  )
}
