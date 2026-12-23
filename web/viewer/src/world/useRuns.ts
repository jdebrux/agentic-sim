import { useEffect, useState } from 'react'
import { fetchRuns, type ListRuns, type RunSummary } from '../api/runs'

const EVERY = 3000

/** The list of runs, kept up to date. Undefined until simserver first answers. */
export function useRuns(list: ListRuns = fetchRuns): RunSummary[] | undefined {
  const [runs, setRuns] = useState<RunSummary[]>()
  useEffect(() => {
    let mounted = true
    let timer: ReturnType<typeof setTimeout>
    const load = async () => {
      try {
        const next = await list()
        if (mounted) setRuns(next)
      } catch {
        // simserver may be restarting. The last answer stays up.
      }
      if (mounted) timer = setTimeout(load, EVERY)
    }
    load()
    return () => {
      mounted = false
      clearTimeout(timer)
    }
  }, [list])
  return runs
}
