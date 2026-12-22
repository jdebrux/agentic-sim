import { createStore } from 'zustand/vanilla'
import { emptyRunLog, type RunLog } from './runLog'

export type Connection = 'idle' | 'connecting' | 'open' | 'ended' | 'failed'

export interface RunState {
  log: RunLog
  connection: Connection
}

/** A store per watched run. React reads it with zustand's `useStore(store, selector)`. */
export const createRunStore = () => createStore<RunState>()(() => ({ log: emptyRunLog, connection: 'idle' }))

export type RunStore = ReturnType<typeof createRunStore>
