/**
 * The viewer's view of simserver's event stream. Mirrors internal/world in Go;
 * docs/viewer-data-contract.md describes the semantics.
 */

export interface Location {
  id: string
  name: string
  description: string
}

/** Mutable agent state, as carried by each tick's snapshot. */
export interface AgentState {
  id: string
  name: string
  location: string
  mood: string
  energy: number
  credits: number
}

/** An agent as it entered the run, including what snapshots leave out. */
export interface AgentProfile extends Omit<AgentState, 'mood'> {
  traits: { friendliness: number; curiosity: number }
  goals: string[]
  /** False if simserver couldn't reach the agent: it is present but never acts. */
  connected: boolean
  /** As declared by whoever started the run; empty if not. */
  model: string
}

export interface RunInfo {
  tickMs: number
  durationMs: number
  locations: Location[]
  agents: AgentProfile[]
}

export interface Snapshot {
  /** State after every action stamped `tick - 1` has been applied. */
  tick: number
  agents: AgentState[]
  locations: Location[]
}

export interface Action {
  seq: number
  tick: number
  /** Usually move, speak, interact, greet, trade, rest or idle, but agents can send anything. */
  type: string
  actorId: string
  targetId: string
  message: string
  reason: string
  /** Destination of a move. */
  location: string
  /** Why the action failed; empty on success. A failed action can still cost energy. */
  error: string
  energyDelta: number
  creditsTransferred: number
}

export type RunEndReason = 'completed' | 'cancelled'

export type RunEvent =
  | { kind: 'start'; seq: number; info: RunInfo }
  | { kind: 'tick'; seq: number; snapshot: Snapshot }
  | { kind: 'action'; seq: number; action: Action }
  | { kind: 'end'; seq: number; reason: RunEndReason }
  /** Numbered but unreadable: kept so it doesn't look like a gap. */
  | { kind: 'unknown'; seq: number }
