import type { Action, AgentProfile, AgentState, Location, RunEvent } from './types'

type Json = Record<string, unknown>

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const objects = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : [])

const location = (v: Json): Location => ({ id: str(v['id']), name: str(v['name']), description: str(v['description']) })

const agentState = (v: Json): AgentState => ({
  id: str(v['id']),
  name: str(v['name']),
  location: str(v['location']),
  mood: str(v['mood']),
  energy: num(v['energy']),
  credits: num(v['credits']),
})

function agentProfile(v: Json): AgentProfile {
  const { mood: _, ...state } = agentState(v)
  const traits = isObject(v['traits']) ? v['traits'] : {}
  return {
    ...state,
    traits: { friendliness: num(traits['friendliness']), curiosity: num(traits['curiosity']) },
    goals: Array.isArray(v['goals']) ? v['goals'].filter((g) => typeof g === 'string') : [],
    connected: v['connected'] === true,
    model: str(v['model']),
  }
}

function action(seq: number, v: Json, payload: Json): Action {
  return {
    seq,
    tick: num(v['tick']),
    type: str(v['type']),
    actorId: str(v['actor_id']),
    targetId: str(v['target_id']),
    message: str(payload['message']),
    reason: str(payload['reason']),
    location: str(payload['location']),
    error: str(payload['error']),
    energyDelta: num(payload['energy_delta']),
    creditsTransferred: num(payload['credits_transferred']),
  }
}

/**
 * Validates one decoded stream message. Returns null only if it has no usable
 * sequence number; anything else malformed becomes `unknown`, so that one bad
 * event never stalls the log.
 */
export function parseEvent(raw: unknown): RunEvent | null {
  if (!isObject(raw)) return null
  const seq = raw['seq']
  if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 1) return null

  const unknown: RunEvent = { kind: 'unknown', seq }
  const payload = isObject(raw['payload']) ? raw['payload'] : {}

  switch (raw['type']) {
    case 'run_start':
      return {
        kind: 'start',
        seq,
        info: {
          tickMs: num(payload['tick_ms']),
          durationMs: num(payload['duration_ms']),
          locations: objects(payload['locations']).map(location),
          agents: objects(payload['agents']).map(agentProfile),
        },
      }
    case 'tick': {
      const snapshot = payload['snapshot']
      if (!isObject(snapshot)) return unknown
      return {
        kind: 'tick',
        seq,
        snapshot: {
          tick: num(snapshot['timestep']),
          agents: objects(snapshot['agents']).map(agentState),
          locations: objects(snapshot['locations']).map(location),
        },
      }
    }
    case 'run_end':
      return { kind: 'end', seq, reason: payload['reason'] === 'cancelled' ? 'cancelled' : 'completed' }
    default:
      // Action events are whatever the agent asked for; all of them name an actor.
      return typeof raw['actor_id'] === 'string' && typeof raw['type'] === 'string'
        ? { kind: 'action', seq, action: action(seq, raw, payload) }
        : unknown
  }
}
