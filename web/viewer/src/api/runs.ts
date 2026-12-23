/** The runs simserver is holding, from GET /simulate. */
export interface RunSummary {
  id: string
  status: string
  ticks: number
}

/** Fetches the list. Stories and tests substitute their own. */
export type ListRuns = () => Promise<RunSummary[]>

/** Entries without an ID are dropped: nothing could be opened from them. */
export function parseRuns(raw: unknown): RunSummary[] {
  const runs = (raw as { runs?: unknown } | null)?.runs
  if (!Array.isArray(runs)) return []
  return runs.flatMap((run: Record<string, unknown> | null) => {
    const { id, status, ticks } = run ?? {}
    if (typeof id !== 'string' || !id) return []
    return [{ id, status: typeof status === 'string' ? status : '', ticks: typeof ticks === 'number' ? ticks : 0 }]
  })
}

export const fetchRuns: ListRuns = async () => {
  const response = await fetch('/simulate')
  if (!response.ok) throw new Error(`listing runs: ${response.status}`)
  return parseRuns(await response.json())
}
