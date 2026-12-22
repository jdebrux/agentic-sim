import { parseEvent } from './parse'
import { applyEvents } from './runLog'
import type { RunStore } from './store'
import type { RunEvent } from './types'

export interface StreamHandlers {
  open(): void
  message(data: string): void
  /** `gaveUp` is true once the connection won't be retried. */
  error(gaveUp: boolean): void
}

/** Opens a stream and returns a function that closes it. Tests substitute their own. */
export type Connect = (url: string, handlers: StreamHandlers) => () => void

const connectEventSource: Connect = (url, handlers) => {
  const source = new EventSource(url)
  source.onopen = () => handlers.open()
  source.onmessage = (message: MessageEvent<string>) => handlers.message(message.data)
  // CLOSED means the browser has given up, e.g. the run no longer exists.
  source.onerror = () => handlers.error(source.readyState === EventSource.CLOSED)
  return () => source.close()
}

/**
 * Feeds a run's event stream into the store until the run ends or the returned
 * stop function is called.
 *
 * Dropped connections are resumed by the browser itself, which sends
 * Last-Event-ID. If an event still goes missing, the stream is reopened from
 * the start and the log ignores what it already has. Messages are applied in
 * batches so replaying a long history doesn't copy the log once per event.
 */
export function watchRun(store: RunStore, runId: string, connectStream: Connect = connectEventSource): () => void {
  let close: () => void = () => {}
  let pending: RunEvent[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let resyncedAt = -1

  const stop = () => {
    clearTimeout(timer)
    timer = undefined
    pending = []
    close()
  }

  const flush = () => {
    timer = undefined
    const { log, gap } = applyEvents(store.getState().log, pending)
    pending = []
    store.setState({ log })
    if (log.ended) {
      // Close now, or the browser reconnects to a stream that has finished.
      stop()
      store.setState({ connection: 'ended' })
    } else if (gap) {
      stop()
      // A second gap with no progress means a replay can't fill it.
      if (resyncedAt === log.lastSeq) store.setState({ connection: 'failed' })
      else {
        resyncedAt = log.lastSeq
        connect()
      }
    }
  }

  const connect = () => {
    store.setState({ connection: 'connecting' })
    close = connectStream(`/simulate/${encodeURIComponent(runId)}/stream`, {
      open: () => store.setState({ connection: 'open' }),
      message: (data) => {
        let raw: unknown
        try {
          raw = JSON.parse(data)
        } catch {
          return // The next event's seq will reveal the gap.
        }
        const event = parseEvent(raw)
        if (!event) return
        pending.push(event)
        timer ??= setTimeout(flush, 0)
      },
      error: (gaveUp) => {
        // Apply what arrived first: if it ended the run, this error is just the close.
        if (timer !== undefined) {
          clearTimeout(timer)
          flush()
          if (store.getState().connection !== 'open') return
        }
        store.setState({ connection: gaveUp ? 'failed' : 'connecting' })
      },
    })
  }

  store.setState({ ...store.getInitialState() })
  connect()
  return stop
}
