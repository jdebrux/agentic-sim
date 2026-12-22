import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRunStore } from './store'
import { type StreamHandlers, watchRun } from './watchRun'

function fakeSource(url: string, handlers: StreamHandlers) {
  return {
    url,
    handlers,
    closed: false,
    send(...events: object[]) {
      for (const event of events) handlers.message(JSON.stringify(event))
      vi.runAllTimers()
    },
  }
}

const tick = (seq: number) => ({ seq, type: 'tick', payload: { snapshot: { timestep: seq - 1 } } })
const end = (seq: number) => ({ seq, type: 'run_end', payload: { reason: 'completed' } })

function watch() {
  const sources: ReturnType<typeof fakeSource>[] = []
  const store = createRunStore()
  const stop = watchRun(store, 'run/1', (url, handlers) => {
    const source = fakeSource(url, handlers)
    sources.push(source)
    return () => {
      source.closed = true
    }
  })
  const latest = () => {
    const source = sources.at(-1)
    if (!source) throw new Error('no source opened')
    return source
  }
  return { store, sources, latest, stop }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('watchRun', () => {
  it('escapes the run id', () => {
    expect(watch().latest().url).toBe('/simulate/run%2F1/stream')
  })

  it('closes the stream when the run ends so the browser does not reconnect', () => {
    const { store, latest } = watch()
    latest().send(tick(1), end(2))
    expect(latest().closed).toBe(true)
    expect(store.getState().connection).toBe('ended')
  })

  it('reopens the stream after a gap and fills it from the replay', () => {
    const { store, sources, latest } = watch()
    latest().send(tick(1), tick(3))
    expect(sources).toHaveLength(2)
    expect(sources[0]?.closed).toBe(true)

    latest().send(tick(1), tick(2), tick(3))
    expect(store.getState().log.lastSeq).toBe(3)
  })

  it('gives up if a replay has the same gap', () => {
    const { store, sources, latest } = watch()
    latest().send(tick(1), tick(3))
    latest().send(tick(1), tick(3))
    expect(sources).toHaveLength(2)
    expect(store.getState().connection).toBe('failed')
  })

  it('leaves dropped connections to the browser, and reports when it gives up', () => {
    const { store, sources, latest } = watch()
    latest().handlers.error(false)
    expect(store.getState().connection).toBe('connecting')
    latest().handlers.error(true)
    expect(store.getState().connection).toBe('failed')
    expect(sources).toHaveLength(1)
  })

  it('applies nothing after being stopped', () => {
    const { store, latest, stop } = watch()
    latest().handlers.message(JSON.stringify(tick(1)))
    stop()
    vi.runAllTimers()
    expect(store.getState().log.lastSeq).toBe(0)
  })
})
